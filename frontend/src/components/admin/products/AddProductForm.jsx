import React, { useEffect, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import InputField from '../../shared/InputField';
import { Button } from '@mui/material';
import { useDispatch, useSelector } from 'react-redux';
import { addNewProductFromDashboard, fetchCategories, updateProductFromDashboard } from '../../../store/actions';
import toast from 'react-hot-toast';
import Spinners from '../../shared/Spinners';
import SelectTextField from '../../shared/SelectTextField';
import Skeleton from '../../shared/Skeleton';
import ErrorPage from '../../shared/ErrorPage';
import { HiSparkles } from 'react-icons/hi2';
import api from '../../../api/api';
import { getPricing, normalizeProductPricing } from '../../../utils/productPricing';

import { prepareProductImage, PRODUCT_IMAGE_ACCEPT, PRODUCT_IMAGE_HELP } from '../../../utils/prepareProductImage';

const AddProductForm = ({ setOpen, product, update=false}) => {
const [loader, setLoader] = useState(false);
const [imageFile, setImageFile] = useState(null);
const [preparingImage, setPreparingImage] = useState(false);
const [selectedCategory, setSelectedCategory] = useState();
const [generatingDescription, setGeneratingDescription] = useState(false);
const [generatedDescription, setGeneratedDescription] = useState(false);
const [draftOptions, setDraftOptions] = useState(null);
const [selectedDraft, setSelectedDraft] = useState(null);
const [cooldownSeconds, setCooldownSeconds] = useState(0);
const descriptionRequest = useRef(null);
const latestProductDetails = useRef({ categoryId: null, imageFile: null });
const { categories } = useSelector((state) => state.products);
const { categoryLoader, errorMessage } = useSelector((state) => state.errors);
const { user } = useSelector((state) => state.auth);
const isAdmin = user && user?.roles?.includes("ROLE_ADMIN");

const dispatch = useDispatch();
    const {
        register,
        control,
        handleSubmit,
        reset,
        setValue,
        getValues,
        formState: { errors }
    } = useForm({
        mode: "onTouched"
    });

    const currentPrice = useWatch({ control, name: "price" });
    const currentDiscount = useWatch({ control, name: "discount" });
    let pricePreview = "";
    try {
        pricePreview = getPricing(currentPrice, currentDiscount).specialPrice.toFixed(2);
    } catch {
        // Keep the preview blank until both editable fields are valid.
    }

    const saveProductHandler = (data) => {
        let validData;
        try {
            validData = normalizeProductPricing(data);
        } catch (error) {
            toast.error(error.message);
            return;
        }
        if(!update) {
            if (!selectedCategory) { toast.error("Create or select a category first."); return; }
            // create new product logic
            const sendData = {
                ...validData,
                categoryId: selectedCategory.categoryId,
            };
            dispatch(addNewProductFromDashboard(
                sendData, toast, reset, setLoader, setOpen, isAdmin, imageFile
            ));
        } else {
            const sendData = {
                ...validData,
                id: product.id,
            };
            dispatch(updateProductFromDashboard(sendData, toast, reset, setLoader, setOpen, isAdmin));
        }
    };


    useEffect(() => {
        if (update && product) {
            setValue("productName", product?.productName);
            setValue("price", product?.price);
            setValue("quantity", product?.quantity);
            setValue("discount", product?.discount);
            setValue("description", product?.description);
        }
    }, [update, product]);


    useEffect(() => {
        if (!update) {
            dispatch(fetchCategories());
        }
    }, [dispatch, update]);

    useEffect(() => {
        if (!categoryLoader && categories) {
            setSelectedCategory(categories[0]);
        }
    }, [categories, categoryLoader]);

    useEffect(() => {
        latestProductDetails.current = { categoryId: selectedCategory?.categoryId, imageFile };
    }, [selectedCategory, imageFile]);

    useEffect(() => () => descriptionRequest.current?.abort(), []);

    useEffect(() => {
        if (cooldownSeconds <= 0) return;
        const timer = setTimeout(() => setCooldownSeconds(seconds => Math.max(0, seconds - 1)), 1000);
        return () => clearTimeout(timer);
    }, [cooldownSeconds]);

    const selectDraft = (draft) => {
        if (!draftOptions || generatingDescription) return;
        if ((getValues("productName") || "").trim() !== draftOptions.productName ||
            selectedCategory?.categoryId !== draftOptions.categoryId ||
            imageFile !== draftOptions.selectedImage) {
            toast("Product details changed. Generate options for the updated product.");
            setDraftOptions(null);
            setSelectedDraft(null);
            return;
        }
        setValue("description", draft, { shouldValidate: true, shouldDirty: true });
        setGeneratedDescription(true);
        setSelectedDraft(draft);
    };

    const generateDescription = async () => {
        if (descriptionRequest.current || loader || preparingImage || cooldownSeconds > 0) return;
        const productName = (getValues("productName") || "").trim();
        const currentText = getValues("description") || "";
        const categoryId = selectedCategory?.categoryId;
        // Do not feed generated marketing text back as factual product data.
        let notes = currentText;
        if (draftOptions?.options.includes(currentText)) {
            const sameProduct = draftOptions.productName === productName &&
                draftOptions.categoryId === categoryId && draftOptions.selectedImage === imageFile;
            notes = sameProduct ? draftOptions.notes : "";
        }
        if (productName.length < 3 || productName.length > 120) {
            toast.error("Enter a product name between 3 and 120 characters first.");
            return;
        }
        if (!categoryId) {
            toast.error("Select a category first.");
            return;
        }

        const controller = new AbortController();
        descriptionRequest.current = controller;
        setGeneratingDescription(true);
        const details = new FormData();
        details.append("productName", productName);
        details.append("categoryId", String(categoryId));
        details.append("notes", notes);
        const selectedImage = imageFile;
        if (selectedImage && selectedImage.size <= 1_000_000) {
            details.append("image", selectedImage);
        } else if (selectedImage) {
            toast("Photo above 1 MB will not be sent to AI. Generating from product details.");
        }
        try {
            const role = isAdmin ? "admin" : "seller";
            const response = await api.post(`/${role}/ai/description`, details, {
                signal: controller.signal,
                timeout: 45000,
            });
            const supplied = Array.isArray(response.data?.descriptions)
                ? response.data.descriptions : [response.data?.description];
            const options = [...new Set(supplied.filter(draft => typeof draft === "string" &&
                draft.trim().length >= 6 && draft.length <= 255))].slice(0, 3);
            if (!options.length) throw new Error("The AI response was not a valid description.");
            // Do not overwrite text entered by the seller, or use outdated details
            // if the form changed while the AI request was in progress.
            if ((getValues("description") || "") !== currentText ||
                (getValues("productName") || "").trim() !== productName ||
                latestProductDetails.current.categoryId !== categoryId ||
                latestProductDetails.current.imageFile !== selectedImage) {
                toast("Product details changed. Generate again for the updated details.");
                return;
            }
            setDraftOptions({options, notes, productName, categoryId, selectedImage});
            setValue("description", options[0], { shouldValidate: true, shouldDirty: true });
            setSelectedDraft(options[0]);
            setGeneratedDescription(true);
        } catch (error) {
            if (!controller.signal.aborted) {
                const message = error.response?.data?.message;
                if (typeof message === "string" && /too many AI requests|AI has reached its usage limit/i.test(message))
                    setCooldownSeconds(60);
                toast.error(typeof message === "string" ? message :
                    "Could not generate a description. Your existing text is unchanged.");
            }
        } finally {
            if (descriptionRequest.current === controller) {
                descriptionRequest.current = null;
                if (!controller.signal.aborted) setGeneratingDescription(false);
            }
        }
    };

    if (categoryLoader) return <Skeleton />
    if (errorMessage) return <ErrorPage message={errorMessage} />

  return (
    <div className='py-5 relative h-full'>
        <form className='space-y-4'
            onSubmit={handleSubmit(saveProductHandler)}>
            <div className='flex md:flex-row flex-col gap-4 w-full'>
                <InputField 
                    label="Product Name"
                    required
                    id="productName"
                    type="text"
                    message="This field is required*"
                    register={register}
                    placeholder="Product Name"
                    errors={errors}
                    />

                {!update && (
                    <SelectTextField
                        label="Select Categories"
                        select={selectedCategory}
                        setSelect={setSelectedCategory}
                        lists={categories}
                    />
                )}
            </div>

            <div className='flex md:flex-row flex-col gap-4 w-full'>
                <InputField 
                    label="Price"
                    required
                    id="price"
                    type="number"
                    message="This field is required*"
                    placeholder="Product Price"
                    register={register}
                    errors={errors}
                    />

                    <InputField 
                    label="Quantity"
                    required
                    id="quantity"
                    type="number"
                    message="This field is required*"
                    register={register}
                    placeholder="Product Quantity"
                    errors={errors}
                    />
            </div>
        <div className="flex md:flex-row flex-col gap-4 w-full">
          <InputField
            label="Discount (%)"
            id="discount"
            type="number"
            message="This field is required*"
            placeholder="0 (optional)"
            register={register}
            errors={errors}
          />
          <div className="flex w-full flex-col gap-1">
            <label htmlFor="specialPrice" className="font-semibold text-sm text-slate-800">Special Price (automatic)</label>
            <input id="specialPrice" type="text" readOnly value={pricePreview}
              placeholder="Calculated from price and discount"
              className="px-2 py-2 border border-slate-300 rounded-md bg-slate-100 text-slate-800 cursor-default" />
            <p className="text-xs text-slate-500">The final price is calculated by the backend.</p>
          </div>
        </div>

        <div className="flex flex-col gap-2 w-full">
            <div className="flex items-center justify-between gap-2">
                <label htmlFor="description" className="font-semibold text-sm text-slate-800">
                    Description
                </label>
                {!update && (
                    <Button
                        type="button"
                        variant="outlined"
                        size="small"
                        disabled={generatingDescription || loader || preparingImage || cooldownSeconds > 0}
                        onClick={generateDescription}
                        startIcon={<HiSparkles aria-hidden="true" />}
                        aria-label="Generate product description with AI"
                        className="shrink-0"
                    >
                        {generatingDescription ? "Generating..." : cooldownSeconds > 0 ? `Retry in ${cooldownSeconds}s` : draftOptions ? "Generate new options" : "Generate with AI"}
                    </Button>
                )}
            </div>
            {!update && <p className="text-xs text-gray-500">
                Get up to three catchy descriptions from one AI request. Add factual notes or a photo (up to 1 MB)
                for better results. Only send product info you are comfortable sharing with the AI service.
            </p>}

            {!update && draftOptions && (
                <section className="rounded-xl border border-indigo-100 bg-indigo-50 p-3" aria-label="AI description options">
                    <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-indigo-800">
                        <HiSparkles aria-hidden="true" /> Choose your favourite draft
                    </p>
                    <div className="grid gap-2">
                        {draftOptions.options.map((draft, index) => (
                            <button key={draft} type="button" onClick={() => selectDraft(draft)}
                                disabled={generatingDescription || loader || preparingImage}
                                aria-pressed={selectedDraft === draft}
                                className={`rounded-lg border p-3 text-left text-sm leading-relaxed transition-colors
                                    disabled:opacity-60 ${selectedDraft === draft
                                    ? "border-indigo-500 bg-white text-indigo-900 ring-1 ring-indigo-500"
                                    : "border-indigo-100 bg-white text-slate-700 hover:border-indigo-400"}`}>
                                <span className="mb-1 block text-xs font-semibold text-indigo-700">
                                    Option {index + 1}{selectedDraft === draft ? " · Selected" : ""}
                                </span>
                                {draft}
                            </button>
                        ))}
                    </div>
                    <p className="mt-2 text-xs text-indigo-700">Choosing an option does not use another AI request.</p>
                </section>
            )}

            <textarea
                id="description"
                rows={5}
                placeholder="Add product description...."
                className={`px-4 py-2 w-full border outline-hidden bg-transparent text-slate-800 rounded-md ${
                    errors["description"]?.message ? "border-red-500" : "border-slate-700" 
                }`}
                maxLength={255}
                {...register("description", {
                    required: {value: true, message:"Description is required"},
                    onChange: () => {setSelectedDraft(null); setGeneratedDescription(false);},
                })}
                />

                {generatedDescription && <p role="status" className="text-xs text-indigo-700">
                    AI-generated draft. Check the details and edit as needed before saving.
                </p>}
                {errors["description"]?.message && (
                    <p className="text-sm font-semibold text-red-600 mt-0">
                        {errors["description"]?.message}
                    </p>
                )}
        </div>

        {!update && <div className="space-y-2">
          <label htmlFor="productImage" className="font-semibold text-sm">Product Image (optional)</label>
          <input id="productImage" type="file" accept={PRODUCT_IMAGE_ACCEPT} className="block w-full border rounded p-2"
            disabled={loader || preparingImage}
            onChange={async event => {
              const input = event.target;
              const file = input.files?.[0];
              setImageFile(null);
              if (!file) return;
              setPreparingImage(true);
              try { setImageFile(await prepareProductImage(file)); }
              catch (error) {
                toast.error(error.message || "Could not prepare image.");
                input.value = "";
              } finally { setPreparingImage(false); }
            }} />
          <p className="text-xs text-gray-600">{preparingImage ? "Preparing image..." : PRODUCT_IMAGE_HELP}</p>
        </div>}
        <div className='flex w-full justify-between items-center mt-6 pb-2'>
            <Button disabled={loader || preparingImage}
                    onClick={() => setOpen(false)}
                    variant='outlined'
                    className='text-white py-[10px] px-4 text-sm font-medium'>
                Cancel
            </Button>

            <Button
                disabled={loader || preparingImage}
                type='submit'
                variant='contained'
                color='primary'
                className='bg-custom-blue text-white  py-[10px] px-4 text-sm font-medium'>
                {loader ? (
                    <div className='flex gap-2 items-center'>
                        <Spinners /> Loading...
                    </div>
                ) : (
                    "Save"
                )}
            </Button>
        </div>
        </form>
    </div>
  )
}

export default AddProductForm
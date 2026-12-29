import React, { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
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

import { prepareProductImage, PRODUCT_IMAGE_ACCEPT, PRODUCT_IMAGE_HELP } from '../../../utils/prepareProductImage';

const AddProductForm = ({ setOpen, product, update=false}) => {
const [loader, setLoader] = useState(false);
const [imageFile, setImageFile] = useState(null);
const [preparingImage, setPreparingImage] = useState(false);
const [selectedCategory, setSelectedCategory] = useState();
const [generatingDescription, setGeneratingDescription] = useState(false);
const [generatedDescription, setGeneratedDescription] = useState(false);
const descriptionRequest = useRef(null);
const latestProductDetails = useRef({ categoryId: null, imageFile: null });
const { categories } = useSelector((state) => state.products);
const { categoryLoader, errorMessage } = useSelector((state) => state.errors);
const { user } = useSelector((state) => state.auth);
const isAdmin = user && user?.roles?.includes("ROLE_ADMIN");

const dispatch = useDispatch();
    const {
        register,
        handleSubmit,
        reset,
        setValue,
        getValues,
        formState: { errors }
    } = useForm({
        mode: "onTouched"
    });

    const saveProductHandler = (data) => {
        if(!update) {
            if (!selectedCategory) { toast.error("Create or select a category first."); return; }
            // create new product logic
            const sendData = {
                ...data,
                categoryId: selectedCategory.categoryId,
            };
            dispatch(addNewProductFromDashboard(
                sendData, toast, reset, setLoader, setOpen, isAdmin, imageFile
            ));
        } else {
            const sendData = {
                ...data,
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
            setValue("specialPrice", product?.specialPrice);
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

    const generateDescription = async () => {
        if (descriptionRequest.current || loader || preparingImage) return;
        const productName = (getValues("productName") || "").trim();
        const notes = getValues("description") || "";
        const categoryId = selectedCategory?.categoryId;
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
        setGeneratedDescription(false);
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
            const draft = response.data?.description;
            if (typeof draft !== "string" || draft.trim().length < 6 || draft.length > 255) {
                throw new Error("The AI response was not a valid description.");
            }
            // Do not overwrite text entered by the seller, or use outdated details
            // if the form changed while the AI request was in progress.
            if ((getValues("description") || "") !== notes ||
                (getValues("productName") || "").trim() !== productName ||
                latestProductDetails.current.categoryId !== categoryId ||
                latestProductDetails.current.imageFile !== selectedImage) {
                toast("Product details changed. Generate again for the updated details.");
                return;
            }
            setValue("description", draft, { shouldValidate: true, shouldDirty: true });
            setGeneratedDescription(true);
        } catch (error) {
            if (!controller.signal.aborted) {
                const message = error.response?.data?.message;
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
            label="Discount"
            id="discount"
            type="number"
            message="This field is required*"
            placeholder="Product Discount"
            register={register}
            errors={errors}
          />
          <InputField
            label="Special Price"
            id="specialPrice"
            type="number"
            message="This field is required*"
            placeholder="Product Discount"
            register={register}
            errors={errors}
          />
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
                        disabled={generatingDescription || loader || preparingImage}
                        onClick={generateDescription}
                        startIcon={<HiSparkles aria-hidden="true" />}
                        aria-label="Generate product description with AI"
                        className="shrink-0"
                    >
                        {generatingDescription ? "Generating..." : "Generate with AI"}
                    </Button>
                )}
            </div>
            {!update && <p className="text-xs text-gray-500">
                Draft from product name, category, your notes and a selected photo (up to 1 MB).
                Only include product information you are comfortable sending to the AI service.
            </p>}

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
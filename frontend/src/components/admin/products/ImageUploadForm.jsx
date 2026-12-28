import React, { useEffect, useRef, useState } from 'react'
import { FaCloudUploadAlt } from 'react-icons/fa'
import Spinners from '../../shared/Spinners';
import { Button } from '@mui/material';
import toast from 'react-hot-toast';
import { useDispatch, useSelector } from 'react-redux';
import { updateProductImageFromDashboard } from '../../../store/actions';

import { prepareProductImage, PRODUCT_IMAGE_ACCEPT, PRODUCT_IMAGE_HELP } from '../../../utils/prepareProductImage';

const ImageUploadForm = ({ setOpen, product }) => {
    const [loader, setLoader] = useState(false);
    const [preparing, setPreparing] = useState(false);
    const fileInputRef = useRef();
    const [previewImage, setPreviewImage] = useState(null);
    const [selectedFile, setSelectedFile] = useState(null);
    const dispatch = useDispatch();

    const { user } = useSelector((state) => state.auth);
    const isAdmin = user && user?.roles?.includes("ROLE_ADMIN");

    useEffect(() => {
        if (!selectedFile) { setPreviewImage(null); return; }
        const url = URL.createObjectURL(selectedFile);
        setPreviewImage(url);
        return () => URL.revokeObjectURL(url);
    }, [selectedFile]);

    const onHandleImageChange = async (e) => {
        const input = e.target;
        const file = input.files?.[0];
        setSelectedFile(null);
        if (!file) return;
        setPreparing(true);
        try {
            setSelectedFile(await prepareProductImage(file));
        } catch (error) {
            toast.error(error.message || "Could not prepare image.");
            input.value = "";
        } finally { setPreparing(false); }
    };

    const addNewImageHandler = async (event) => {
        event.preventDefault();
        if (!selectedFile) {
            toast.error("Please select an image before saving.");
            return;
        }

        const formData = new FormData();
        formData.append("image", selectedFile);

        dispatch(updateProductImageFromDashboard(formData, product.id, toast, setLoader, setOpen, isAdmin));
    };

    const handleClearImage = () => {
        setPreviewImage(null);
        setSelectedFile(null);
        fileInputRef.current.value = null;
    };

  return (
    <div className='py-5 relative h-full'>
        <form className='space-y-4' onSubmit={addNewImageHandler}>
            <div className='flex flex-col gap-4 w-full'>
                <label className='flex items-center gap-2 cursor-pointer text-custom-blue border border-dashed border-custom-blue rounded-md p-3 w-full justify-center'>
                    <FaCloudUploadAlt size={24}/>
                    <span>Upload Product Image</span>
                    <input 
                        type='file'
                        ref={fileInputRef}
                        onChange={onHandleImageChange}
                        className='hidden'
                        accept={PRODUCT_IMAGE_ACCEPT}
                        disabled={loader || preparing}/>
                </label>
                <p className='text-xs text-gray-600'>{preparing ? 'Preparing image...' : PRODUCT_IMAGE_HELP}</p>

                {previewImage && (
                    <div>
                        <img
                            src={previewImage}
                            alt='Image Preview'
                            className='h-60 max-w-full object-contain rounded-md mb-2'/>

                        <button
                            type='button'
                            onClick={handleClearImage}
                            className='bg-rose-600 text-white px-2 py-1 rounded-md'>Clear Image</button>
                    </div>
                )}
            </div>

            <div className='flex w-full justify-between items-center mt-6 pb-2'>
            <Button disabled={loader || preparing}
                    onClick={() => setOpen(false)}
                    variant='outlined'
                    className='text-white py-[10px] px-4 text-sm font-medium'>
                Cancel
            </Button>

            <Button
                disabled={loader || preparing || !selectedFile}
                type='submit'
                variant='contained'
                color='primary'
                className='bg-custom-blue text-white  py-[10px] px-4 text-sm font-medium'>
                {loader ? (
                    <div className='flex gap-2 items-center'>
                        <Spinners /> Loading...
                    </div>
                ) : (
                    "Update"
                )}
            </Button>
        </div>
        </form>
    </div>
  )
}

export default ImageUploadForm
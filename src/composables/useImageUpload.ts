import { ref } from "vue";
import { supabase } from "@/lib/supabase";

export function useImageUpload(bucket: string = "product-images") {
    const uploading = ref(false);
    const error = ref<string | null>(null);

    const uploadImage = async (file: File, folder: string = ""): Promise<string | null> => {
        uploading.value = true;
        error.value = null;

        try {
            // Validate file type
            const allowedTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
            if (!allowedTypes.includes(file.type)) {
                throw new Error("Invalid file type. Please upload a JPEG, PNG, GIF, or WebP image.");
            }

            // Validate file size (5MB max)
            const maxSize = 5 * 1024 * 1024;
            if (file.size > maxSize) {
                throw new Error("File too large. Maximum size is 5MB.");
            }

            // Generate unique filename
            const fileExt = file.name.split(".").pop();
            const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}.${fileExt}`;
            const filePath = folder ? `${folder}/${fileName}` : fileName;

            // Upload to Supabase Storage
            const { error: uploadError } = await supabase.storage
                .from(bucket)
                .upload(filePath, file, {
                    cacheControl: "3600",
                    upsert: false,
                });

            if (uploadError) throw uploadError;

            // Get public URL
            const { data: urlData } = supabase.storage
                .from(bucket)
                .getPublicUrl(filePath);

            return urlData.publicUrl;
        } catch (err) {
            error.value = err instanceof Error ? err.message : "Failed to upload image";
            console.error("Image upload error:", err);
            return null;
        } finally {
            uploading.value = false;
        }
    };

    const deleteImage = async (imageUrl: string): Promise<boolean> => {
        try {
            // Extract file path from URL
            const urlParts = imageUrl.split(`/storage/v1/object/public/${bucket}/`);
            if (urlParts.length !== 2) {
                console.warn("Could not extract file path from URL:", imageUrl);
                return false;
            }

            const filePath = urlParts[1];

            const { error: deleteError } = await supabase.storage
                .from(bucket)
                .remove([filePath]);

            if (deleteError) throw deleteError;
            return true;
        } catch (err) {
            console.error("Image delete error:", err);
            return false;
        }
    };

    return {
        uploading,
        error,
        uploadImage,
        deleteImage,
    };
}

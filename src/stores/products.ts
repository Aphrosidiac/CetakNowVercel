import { defineStore } from "pinia";
import { ref } from "vue";
import { supabase } from "@/lib/supabase";

export interface Product {
  id: string;
  sku: string | null;
  name: string;
  description: string | null;
  unit: string;
  unit_price: number;
  tax_rate: number;
  is_active: boolean;
  category_id: string | null;
  image_url: string | null;
  category?: {
    id: string;
    name: string;
    color: string;
  };
  created_at: string;
  updated_at: string;
}

export interface ProductFormData {
  sku?: string;
  name: string;
  description?: string;
  unit?: string;
  unit_price?: number;
  tax_rate?: number;
  is_active?: boolean;
  category_id?: string | null;
  image_url?: string | null;
}

export const useProductsStore = defineStore("products", () => {
  const products = ref<Product[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const hasFetched = ref(false);
  let fetchPromise: Promise<void> | null = null;

  async function fetchProducts(force = false) {
    // If already fetched and not forcing, skip
    if (hasFetched.value && !force && products.value.length > 0) {
      return;
    }
    
    // If already fetching, wait for that promise
    if (fetchPromise && loading.value) {
      return fetchPromise;
    }
    
    fetchPromise = (async () => {
      try {
        loading.value = true;
        error.value = null;

        const { data, error: fetchError } = await supabase
          .from("products")
          .select(`
            *,
            category:product_categories(id, name, color)
          `)
          .order("name", { ascending: true });

        if (fetchError) throw fetchError;
        products.value = data || [];
        hasFetched.value = true;
      } catch (err) {
        error.value = err instanceof Error ? err.message : "Failed to fetch products";
        console.error("Error fetching products:", err);
      } finally {
        loading.value = false;
        fetchPromise = null;
      }
    })();
    
    return fetchPromise;
  }
  
  // Reset fetch state (useful when session changes)
  function resetFetchState() {
    hasFetched.value = false;
  }

  async function getProduct(id: string) {
    try {
      const { data, error: fetchError } = await supabase
        .from("products")
        .select("*")
        .eq("id", id)
        .single();

      if (fetchError) throw fetchError;
      return { data, error: null };
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : "Failed to fetch product" };
    }
  }

  async function createProduct(productData: ProductFormData) {
    try {
      loading.value = true;
      error.value = null;

      const { data: { user } } = await supabase.auth.getUser();

      const { data, error: insertError } = await supabase
        .from("products")
        .insert({
          ...productData,
          created_by: user?.id,
        })
        .select()
        .single();

      if (insertError) throw insertError;
      
      products.value.push(data);
      return { data, error: null };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to create product";
      error.value = message;
      return { data: null, error: message };
    } finally {
      loading.value = false;
    }
  }

  async function updateProduct(id: string, productData: Partial<ProductFormData>) {
    try {
      loading.value = true;
      error.value = null;

      const { data, error: updateError } = await supabase
        .from("products")
        .update({
          ...productData,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .select()
        .single();

      if (updateError) throw updateError;

      const index = products.value.findIndex((p) => p.id === id);
      if (index !== -1) {
        products.value[index] = data;
      }

      return { data, error: null };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to update product";
      error.value = message;
      return { data: null, error: message };
    } finally {
      loading.value = false;
    }
  }

  async function deleteProduct(id: string) {
    try {
      loading.value = true;
      error.value = null;

      const { error: deleteError } = await supabase
        .from("products")
        .delete()
        .eq("id", id);

      if (deleteError) throw deleteError;

      products.value = products.value.filter((p) => p.id !== id);
      return { error: null };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to delete product";
      error.value = message;
      return { error: message };
    } finally {
      loading.value = false;
    }
  }

  async function searchProducts(query: string) {
    try {
      const { data, error: searchError } = await supabase
        .from("products")
        .select("*")
        .or(`name.ilike.%${query}%,sku.ilike.%${query}%,description.ilike.%${query}%`)
        .eq("is_active", true)
        .order("name", { ascending: true })
        .limit(20);

      if (searchError) throw searchError;
      return { data, error: null };
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : "Search failed" };
    }
  }

  return {
    products,
    loading,
    error,
    hasFetched,
    fetchProducts,
    getProduct,
    createProduct,
    updateProduct,
    deleteProduct,
    searchProducts,
    resetFetchState,
  };
});

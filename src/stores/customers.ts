import { defineStore } from "pinia";
import { ref } from "vue";
import { supabase, handleSupabaseError } from "@/lib/supabase";

export interface Customer {
  id: string;
  customer_code: string | null;
  company_name: string;
  contact_person: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  country: string;
  tax_id: string | null;
  birthday: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CustomerFormData {
  customer_code?: string;
  company_name: string;
  contact_person?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  country?: string;
  tax_id?: string;
  birthday?: string;
  notes?: string;
  is_active?: boolean;
}

export const useCustomersStore = defineStore("customers", () => {
  const customers = ref<Customer[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const hasFetched = ref(false);
  let fetchPromise: Promise<void> | null = null;

  async function fetchCustomers(force = false) {
    // If already fetched and not forcing, skip - no loading state change
    if (hasFetched.value && !force && customers.value.length > 0) {
      return;
    }
    
    // If already fetching, wait for that promise - no loading state change
    if (fetchPromise && loading.value) {
      return fetchPromise;
    }
    
    fetchPromise = (async () => {
      try {
        // Only show loading if we don't have any data yet
        if (customers.value.length === 0) {
          loading.value = true;
        }
        error.value = null;

        // Fetching customers...
        const { data, error: fetchError } = await supabase
          .from("customers")
          .select("*")
          .order("company_name", { ascending: true });

        if (fetchError) {
          if (handleSupabaseError(fetchError)) return;
          throw fetchError;
        }
        customers.value = data || [];
        hasFetched.value = true;
      } catch (err) {
        error.value = err instanceof Error ? err.message : "Failed to fetch customers";
        console.error("Error fetching customers:", err);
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

  async function getCustomer(id: string) {
    try {
      const { data, error: fetchError } = await supabase
        .from("customers")
        .select("*")
        .eq("id", id)
        .single();

      if (fetchError) throw fetchError;
      return { data, error: null };
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : "Failed to fetch customer" };
    }
  }

  async function createCustomer(customerData: CustomerFormData) {
    try {
      loading.value = true;
      error.value = null;

      const { data: { user } } = await supabase.auth.getUser();

      const { data, error: insertError } = await supabase
        .from("customers")
        .insert({
          ...customerData,
          created_by: user?.id,
        })
        .select()
        .single();

      if (insertError) throw insertError;
      
      customers.value.push(data);
      return { data, error: null };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to create customer";
      error.value = message;
      return { data: null, error: message };
    } finally {
      loading.value = false;
    }
  }

  async function updateCustomer(id: string, customerData: Partial<CustomerFormData>) {
    try {
      loading.value = true;
      error.value = null;

      const { data, error: updateError } = await supabase
        .from("customers")
        .update({
          ...customerData,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .select()
        .single();

      if (updateError) throw updateError;

      const index = customers.value.findIndex((c) => c.id === id);
      if (index !== -1) {
        customers.value[index] = data;
      }

      return { data, error: null };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to update customer";
      error.value = message;
      return { data: null, error: message };
    } finally {
      loading.value = false;
    }
  }

  async function deleteCustomer(id: string) {
    try {
      loading.value = true;
      error.value = null;

      const { error: deleteError } = await supabase
        .from("customers")
        .delete()
        .eq("id", id);

      if (deleteError) throw deleteError;

      customers.value = customers.value.filter((c) => c.id !== id);
      return { error: null };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to delete customer";
      error.value = message;
      return { error: message };
    } finally {
      loading.value = false;
    }
  }

  async function searchCustomers(query: string) {
    try {
      const { data, error: searchError } = await supabase
        .from("customers")
        .select("*")
        .or(`company_name.ilike.%${query}%,contact_person.ilike.%${query}%,email.ilike.%${query}%`)
        .order("company_name", { ascending: true })
        .limit(20);

      if (searchError) throw searchError;
      return { data, error: null };
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : "Search failed" };
    }
  }

  return {
    customers,
    loading,
    error,
    hasFetched,
    fetchCustomers,
    getCustomer,
    createCustomer,
    updateCustomer,
    deleteCustomer,
    searchCustomers,
    resetFetchState,
  };
});

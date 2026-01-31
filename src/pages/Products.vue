<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from "vue";
import { useProductsStore, type Product, type ProductFormData } from "@/stores/products";
import { useProductCategoriesStore, type ProductCategory, type ProductCategoryFormData } from "@/stores/productCategories";
import { useImageUpload } from "@/composables/useImageUpload";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";

const productsStore = useProductsStore();
const categoriesStore = useProductCategoriesStore();
const { uploading: imageUploading, error: imageError, uploadImage, deleteImage } = useImageUpload("product-images");

const fileInputRef = ref<HTMLInputElement | null>(null);

const searchQuery = ref("");
const showModal = ref(false);
const showDeleteModal = ref(false);
const editingProduct = ref<Product | null>(null);
const deletingProduct = ref<Product | null>(null);

const formData = ref<ProductFormData>({
  sku: "",
  name: "",
  description: "",
  unit: "pcs",
  unit_price: 0,
  tax_rate: 0,
  is_active: true,
  category_id: null,
});

// Category management
const showCategoryModal = ref(false);
const showDeleteCategoryModal = ref(false);
const editingCategory = ref<ProductCategory | null>(null);
const deletingCategory = ref<ProductCategory | null>(null);
const categoryFormData = ref<ProductCategoryFormData>({
  name: "",
  description: "",
  color: "#3b82f6",
  sort_order: 0,
  is_active: true,
});
const categoryFormError = ref("");

const formError = ref("");
const formSuccess = ref("");

// Pagination
const currentPage = ref(1);
const pageSize = ref(10);

const filteredProducts = computed(() => {
  let result = productsStore.products;
  
  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase();
    result = result.filter(
      (p) =>
        p.name.toLowerCase().includes(query) ||
        p.sku?.toLowerCase().includes(query) ||
        p.description?.toLowerCase().includes(query)
    );
  }
  
  return result;
});

const paginatedProducts = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value;
  const end = start + pageSize.value;
  return filteredProducts.value.slice(start, end);
});

const totalPages = computed(() => Math.ceil(filteredProducts.value.length / pageSize.value));

// Handle visibility change to re-fetch data when tab becomes visible
const handleVisibilityChange = async () => {
  if (document.visibilityState === "visible") {
    // Force re-fetch when returning to tab to ensure fresh data
    await productsStore.fetchProducts(true);
  }
};

onMounted(async () => {
  await Promise.all([
    productsStore.fetchProducts(),
    categoriesStore.fetchCategories(),
  ]);
  // Listen for visibility changes
  document.addEventListener("visibilitychange", handleVisibilityChange);
});

onUnmounted(() => {
  // Clean up event listener
  document.removeEventListener("visibilitychange", handleVisibilityChange);
});

const resetForm = () => {
  formData.value = {
    sku: "",
    name: "",
    description: "",
    unit: "pcs",
    unit_price: 0,
    tax_rate: 0,
    is_active: true,
    category_id: null,
    image_url: null,
  };
  formError.value = "";
};

const openAddModal = () => {
  editingProduct.value = null;
  resetForm();
  showModal.value = true;
};

const openEditModal = (product: Product) => {
  editingProduct.value = product;
  formData.value = {
    sku: product.sku || "",
    name: product.name,
    description: product.description || "",
    unit: product.unit || "pcs",
    unit_price: product.unit_price,
    tax_rate: product.tax_rate,
    is_active: product.is_active,
    category_id: product.category_id || null,
    image_url: product.image_url || null,
  };
  formError.value = "";
  showModal.value = true;
};

const openDeleteModal = (product: Product) => {
  deletingProduct.value = product;
  showDeleteModal.value = true;
};

const handleFileSelect = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  if (!input.files || input.files.length === 0) return;

  const file = input.files[0];
  const imageUrl = await uploadImage(file, "products");
  
  if (imageUrl) {
    formData.value.image_url = imageUrl;
  } else if (imageError.value) {
    formError.value = imageError.value;
  }
  
  // Reset file input
  input.value = "";
};

const handleRemoveImage = async () => {
  if (formData.value.image_url) {
    await deleteImage(formData.value.image_url);
    formData.value.image_url = null;
  }
};

const triggerFileInput = () => {
  fileInputRef.value?.click();
};

const handleSave = async () => {
  formError.value = "";
  
  if (!formData.value.name) {
    formError.value = "Product name is required";
    return;
  }

  if (editingProduct.value) {
    const { error } = await productsStore.updateProduct(editingProduct.value.id, formData.value);
    if (error) {
      formError.value = error;
    } else {
      showModal.value = false;
      formSuccess.value = "Product updated successfully!";
      setTimeout(() => (formSuccess.value = ""), 3000);
    }
  } else {
    const { error } = await productsStore.createProduct(formData.value);
    if (error) {
      formError.value = error;
    } else {
      showModal.value = false;
      formSuccess.value = "Product created successfully!";
      setTimeout(() => (formSuccess.value = ""), 3000);
    }
  }
};

const handleDelete = async () => {
  if (!deletingProduct.value) return;

  const { error } = await productsStore.deleteProduct(deletingProduct.value.id);
  if (error) {
    formError.value = error;
  } else {
    showDeleteModal.value = false;
    formSuccess.value = "Product deleted successfully!";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const goToPage = (page: number) => {
  if (page >= 1 && page <= totalPages.value) {
    currentPage.value = page;
  }
};

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(amount);
};

// Category management functions
const resetCategoryForm = () => {
  categoryFormData.value = {
    name: "",
    description: "",
    color: "#3b82f6",
    sort_order: categoriesStore.categories.length,
    is_active: true,
  };
  categoryFormError.value = "";
};

const openAddCategoryModal = () => {
  editingCategory.value = null;
  resetCategoryForm();
  showCategoryModal.value = true;
};

const openEditCategoryModal = (category: ProductCategory) => {
  editingCategory.value = category;
  categoryFormData.value = {
    name: category.name,
    description: category.description || "",
    color: category.color || "#3b82f6",
    sort_order: category.sort_order,
    is_active: category.is_active,
  };
  categoryFormError.value = "";
  showCategoryModal.value = true;
};

const openDeleteCategoryModal = (category: ProductCategory) => {
  deletingCategory.value = category;
  showDeleteCategoryModal.value = true;
};

const handleSaveCategory = async () => {
  categoryFormError.value = "";
  
  if (!categoryFormData.value.name) {
    categoryFormError.value = "Category name is required";
    return;
  }

  if (editingCategory.value) {
    const { error } = await categoriesStore.updateCategory(editingCategory.value.id, categoryFormData.value);
    if (error) {
      categoryFormError.value = error;
    } else {
      showCategoryModal.value = false;
      formSuccess.value = "Category updated successfully!";
      setTimeout(() => (formSuccess.value = ""), 3000);
    }
  } else {
    const { error } = await categoriesStore.createCategory(categoryFormData.value);
    if (error) {
      categoryFormError.value = error;
    } else {
      showCategoryModal.value = false;
      formSuccess.value = "Category created successfully!";
      setTimeout(() => (formSuccess.value = ""), 3000);
    }
  }
};

const handleDeleteCategory = async () => {
  if (!deletingCategory.value) return;

  const { error } = await categoriesStore.deleteCategory(deletingCategory.value.id);
  if (error) {
    categoryFormError.value = error;
  } else {
    showDeleteCategoryModal.value = false;
    formSuccess.value = "Category deleted successfully!";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const getCategoryProductCount = (categoryId: string) => {
  return productsStore.products.filter(p => p.category_id === categoryId).length;
};
</script>

<template>
  <div class="mt-8">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row items-center">
      <h2 class="mr-auto text-lg font-medium">Products & Services</h2>
      <Button variant="primary" @click="openAddModal">
        <Lucide icon="Plus" class="w-4 h-4 mr-2" />
        Add Product
      </Button>
    </div>

    <!-- Success Alert -->
    <Alert v-if="formSuccess" variant="soft-success" class="mt-5 flex items-center">
      <Lucide icon="CheckCircle" class="w-6 h-6 mr-2" />
      {{ formSuccess }}
    </Alert>

    <!-- Stats -->
    <div class="grid grid-cols-12 gap-6 mt-5">
      <div class="col-span-12 lg:col-span-3">
        <div class="box p-5">
          <div class="flex items-center">
            <div class="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center">
              <Lucide icon="Package" class="w-6 h-6 text-primary" />
            </div>
            <div class="ml-4">
              <div class="text-2xl font-bold">{{ productsStore.products.length }}</div>
              <div class="text-slate-500 text-sm">Total Products</div>
            </div>
          </div>
        </div>
      </div>
      <div class="col-span-12 lg:col-span-3">
        <div class="box p-5">
          <div class="flex items-center">
            <div class="w-12 h-12 rounded-full bg-success/20 flex items-center justify-center">
              <Lucide icon="CheckCircle" class="w-6 h-6 text-success" />
            </div>
            <div class="ml-4">
              <div class="text-2xl font-bold">
                {{ productsStore.products.filter(p => p.is_active).length }}
              </div>
              <div class="text-slate-500 text-sm">Active</div>
            </div>
          </div>
        </div>
      </div>
      <div class="col-span-12 lg:col-span-3">
        <div class="box p-5">
          <div class="flex items-center">
            <div class="w-12 h-12 rounded-full bg-warning/20 flex items-center justify-center">
              <Lucide icon="FolderOpen" class="w-6 h-6 text-warning" />
            </div>
            <div class="ml-4">
              <div class="text-2xl font-bold">{{ categoriesStore.categories.length }}</div>
              <div class="text-slate-500 text-sm">Categories</div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Category Settings (Compact) -->
    <div class="box mt-5">
      <div class="px-4 py-3 border-b border-slate-200 dark:border-darkmode-400 flex items-center justify-between">
        <h3 class="text-sm font-medium">Product Categories</h3>
        <Button variant="outline-primary" size="sm" class="!py-1 !px-2 text-xs" @click="openAddCategoryModal">
          <Lucide icon="Plus" class="w-3 h-3 mr-1" />
          Add
        </Button>
      </div>
      <div class="px-4 py-3">
        <div v-if="categoriesStore.categories.length === 0" class="text-center py-4 text-slate-500 text-sm">
          <p>No categories yet.</p>
        </div>
        <div v-else class="flex flex-wrap gap-2">
          <div
            v-for="category in categoriesStore.categories"
            :key="category.id"
            class="inline-flex items-center gap-2 px-2 py-1 border border-slate-200 rounded-md text-sm hover:bg-slate-50"
          >
            <span class="w-2.5 h-2.5 rounded-full" :style="{ backgroundColor: category.color }"></span>
            <span class="font-medium">{{ category.name }}</span>
            <span class="text-xs text-slate-400">({{ getCategoryProductCount(category.id) }})</span>
            <button class="text-slate-400 hover:text-primary" @click="openEditCategoryModal(category)">
              <Lucide icon="Pencil" class="w-3 h-3" />
            </button>
            <button class="text-slate-400 hover:text-danger" @click="openDeleteCategoryModal(category)">
              <Lucide icon="Trash2" class="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Table -->
    <div class="box mt-5">
      <div class="p-5 border-b border-slate-200 dark:border-darkmode-400">
        <div class="flex flex-col sm:flex-row gap-3">
          <div class="flex-1 relative">
            <Lucide icon="Search" class="absolute inset-y-0 left-0 w-4 h-4 my-auto ml-3 text-slate-500" />
            <FormInput
              v-model="searchQuery"
              type="text"
              class="pl-10"
              placeholder="Search products..."
            />
          </div>
          <select
            v-model="pageSize"
            class="px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent"
          >
            <option :value="10">10 per page</option>
            <option :value="25">25 per page</option>
            <option :value="50">50 per page</option>
          </select>
        </div>
      </div>

      <div class="overflow-auto">
        <table class="w-full text-left">
          <thead>
            <tr class="bg-slate-100 dark:bg-darkmode-400">
              <th class="px-5 py-3 font-medium">SKU</th>
              <th class="px-5 py-3 font-medium">Product Name</th>
              <th class="px-5 py-3 font-medium">Category</th>
              <th class="px-5 py-3 font-medium">Unit</th>
              <th class="px-5 py-3 font-medium text-right">Price</th>
              <th class="px-5 py-3 font-medium text-right">Tax %</th>
              <th class="px-5 py-3 font-medium">Status</th>
              <th class="px-5 py-3 font-medium text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="product in paginatedProducts"
              :key="product.id"
              class="border-b border-slate-200 dark:border-darkmode-400 hover:bg-slate-50 dark:hover:bg-darkmode-400"
            >
              <td class="px-5 py-4 font-medium">{{ product.sku || '-' }}</td>
              <td class="px-5 py-4">
                <div class="font-medium">{{ product.name }}</div>
                <div v-if="product.description" class="text-xs text-slate-500 truncate max-w-xs">{{ product.description }}</div>
              </td>
              <td class="px-5 py-4">
                <span 
                  v-if="product.category" 
                  class="inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium"
                  :style="{ backgroundColor: product.category.color + '20', color: product.category.color }"
                >
                  <span class="w-2 h-2 rounded-full" :style="{ backgroundColor: product.category.color }"></span>
                  {{ product.category.name }}
                </span>
                <span v-else class="text-slate-400">-</span>
              </td>
              <td class="px-5 py-4">{{ product.unit }}</td>
              <td class="px-5 py-4 text-right font-medium">{{ formatCurrency(product.unit_price) }}</td>
              <td class="px-5 py-4 text-right">{{ product.tax_rate }}%</td>
              <td class="px-5 py-4">
                <span
                  :class="[
                    'px-2 py-1 rounded-full text-xs font-medium',
                    product.is_active ? 'bg-success/20 text-success' : 'bg-danger/20 text-danger',
                  ]"
                >
                  {{ product.is_active ? 'Active' : 'Inactive' }}
                </span>
              </td>
              <td class="px-5 py-4">
                <div class="flex items-center justify-center gap-2">
                  <button class="text-primary hover:text-primary/80" @click="openEditModal(product)">
                    <Lucide icon="Pencil" class="w-4 h-4" />
                  </button>
                  <button class="text-danger hover:text-danger/80" @click="openDeleteModal(product)">
                    <Lucide icon="Trash2" class="w-4 h-4" />
                  </button>
                </div>
              </td>
            </tr>
            <tr v-if="productsStore.loading && paginatedProducts.length === 0">
              <td colspan="8" class="px-5 py-10 text-center text-slate-500">
                <Lucide icon="Loader2" class="w-12 h-12 mx-auto mb-3 text-primary animate-spin" />
                <p>Loading products...</p>
              </td>
            </tr>
            <tr v-else-if="paginatedProducts.length === 0">
              <td colspan="8" class="px-5 py-10 text-center text-slate-500">
                <Lucide icon="Package" class="w-12 h-12 mx-auto mb-3 text-slate-300" />
                <p>No products found</p>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Pagination -->
      <div class="p-5 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div class="text-slate-500 text-sm">
          Showing {{ (currentPage - 1) * pageSize + 1 }} to {{ Math.min(currentPage * pageSize, filteredProducts.length) }} of {{ filteredProducts.length }} entries
        </div>
        <div class="flex gap-2">
          <Button
            variant="outline-secondary"
            size="sm"
            :disabled="currentPage === 1"
            @click="goToPage(currentPage - 1)"
          >
            <Lucide icon="ChevronLeft" class="w-4 h-4" />
          </Button>
          <template v-for="page in totalPages" :key="page">
            <Button
              v-if="page === 1 || page === totalPages || (page >= currentPage - 1 && page <= currentPage + 1)"
              :variant="page === currentPage ? 'primary' : 'outline-secondary'"
              size="sm"
              @click="goToPage(page)"
            >
              {{ page }}
            </Button>
          </template>
          <Button
            variant="outline-secondary"
            size="sm"
            :disabled="currentPage === totalPages"
            @click="goToPage(currentPage + 1)"
          >
            <Lucide icon="ChevronRight" class="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>

    <!-- Add/Edit Modal -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition-all duration-200 ease-out"
        leave-active-class="transition-all duration-150 ease-in"
        enter-from-class="opacity-0"
        leave-to-class="opacity-0"
      >
        <div v-if="showModal" class="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto p-4">
          <div class="fixed inset-0 bg-black/60" @click="showModal = false"></div>
          <div class="relative bg-white dark:bg-darkmode-600 rounded-lg shadow-lg w-full max-w-lg p-6 z-10 animate-modal-in">
            <div class="flex items-center justify-between mb-5">
              <h3 class="text-lg font-medium">{{ editingProduct ? 'Edit' : 'Add' }} Product</h3>
              <button @click="showModal = false"><Lucide icon="X" class="w-5 h-5" /></button>
            </div>

            <Alert v-if="formError" variant="soft-danger" class="mb-5">{{ formError }}</Alert>

            <form @submit.prevent="handleSave">
              <div class="grid grid-cols-2 gap-4">
                <div>
                  <FormLabel>SKU</FormLabel>
                  <FormInput v-model="formData.sku" type="text" placeholder="e.g. PRD001" />
                </div>
                <div>
                  <FormLabel>Unit</FormLabel>
                  <select v-model="formData.unit" class="w-full px-3 py-2 border border-slate-200 rounded-md">
                    <option value="pcs">Pieces (pcs)</option>
                    <option value="unit">Unit</option>
                    <option value="box">Box</option>
                    <option value="set">Set</option>
                    <option value="kg">Kilogram (kg)</option>
                    <option value="m">Meter (m)</option>
                    <option value="sqm">Sq. Meter (sqm)</option>
                    <option value="hour">Hour</option>
                    <option value="day">Day</option>
                    <option value="job">Job</option>
                  </select>
                </div>
              </div>

              <div class="mt-3">
                <FormLabel>Product Name *</FormLabel>
                <FormInput v-model="formData.name" type="text" placeholder="Product or service name" />
              </div>

              <div class="mt-3">
                <FormLabel>Category</FormLabel>
                <select v-model="formData.category_id" class="w-full px-3 py-2 border border-slate-200 rounded-md">
                  <option :value="null">No Category</option>
                  <option v-for="cat in categoriesStore.categories" :key="cat.id" :value="cat.id">
                    {{ cat.name }}
                  </option>
                </select>
              </div>

              <div class="mt-3">
                <FormLabel>Description</FormLabel>
                <FormTextarea v-model="formData.description" placeholder="Product description" rows="2" />
              </div>

              <div class="mt-3">
                <FormLabel>Product Image</FormLabel>
                <div class="flex gap-3 items-start">
                  <div class="w-24 h-24 border-2 border-dashed border-slate-300 rounded-lg overflow-hidden bg-slate-50 flex items-center justify-center flex-shrink-0 relative group">
                    <img 
                      v-if="formData.image_url" 
                      :src="formData.image_url" 
                      class="w-full h-full object-cover"
                    />
                    <Lucide v-else icon="Image" class="w-10 h-10 text-slate-300" />
                    <!-- Overlay for existing image -->
                    <div 
                      v-if="formData.image_url" 
                      class="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2"
                    >
                      <button 
                        type="button"
                        class="p-1.5 bg-white rounded-full text-slate-700 hover:bg-slate-100"
                        @click="triggerFileInput"
                      >
                        <Lucide icon="Pencil" class="w-4 h-4" />
                      </button>
                      <button 
                        type="button"
                        class="p-1.5 bg-white rounded-full text-danger hover:bg-slate-100"
                        @click="handleRemoveImage"
                      >
                        <Lucide icon="Trash2" class="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div class="flex-1">
                    <input
                      ref="fileInputRef"
                      type="file"
                      accept="image/jpeg,image/png,image/gif,image/webp"
                      class="hidden"
                      @change="handleFileSelect"
                    />
                    <Button 
                      type="button" 
                      variant="outline-secondary" 
                      class="w-full"
                      :disabled="imageUploading"
                      @click="triggerFileInput"
                    >
                      <Lucide v-if="imageUploading" icon="Loader2" class="w-4 h-4 mr-2 animate-spin" />
                      <Lucide v-else icon="Upload" class="w-4 h-4 mr-2" />
                      {{ imageUploading ? 'Uploading...' : (formData.image_url ? 'Change Image' : 'Upload Image') }}
                    </Button>
                    <p class="text-xs text-slate-500 mt-2">JPEG, PNG, GIF or WebP. Max 5MB.</p>
                  </div>
                </div>
              </div>

              <div class="grid grid-cols-2 gap-4 mt-3">
                <div>
                  <FormLabel>Unit Price (RM)</FormLabel>
                  <FormInput v-model.number="formData.unit_price" type="number" step="0.01" min="0" placeholder="0.00" />
                </div>
                <div>
                  <FormLabel>Tax Rate (%)</FormLabel>
                  <FormInput v-model.number="formData.tax_rate" type="number" step="0.1" min="0" max="100" placeholder="0" />
                </div>
              </div>

              <div class="mt-3">
                <FormLabel>Status</FormLabel>
                <div class="flex items-center gap-4 mt-2">
                  <label class="flex items-center cursor-pointer">
                    <input type="radio" v-model="formData.is_active" :value="true" class="w-4 h-4" />
                    <span class="ml-2 text-sm">Active</span>
                  </label>
                  <label class="flex items-center cursor-pointer">
                    <input type="radio" v-model="formData.is_active" :value="false" class="w-4 h-4" />
                    <span class="ml-2 text-sm">Inactive</span>
                  </label>
                </div>
              </div>

              <div class="flex justify-end gap-3 mt-5">
                <Button type="button" variant="outline-secondary" @click="showModal = false">Cancel</Button>
                <Button type="submit" variant="primary" :disabled="productsStore.loading">
                  {{ productsStore.loading ? 'Saving...' : 'Save' }}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Delete Modal -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition-all duration-200 ease-out"
        leave-active-class="transition-all duration-150 ease-in"
        enter-from-class="opacity-0"
        leave-to-class="opacity-0"
      >
        <div v-if="showDeleteModal" class="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto">
          <div class="fixed inset-0 bg-black/60" @click="showDeleteModal = false"></div>
          <div class="relative bg-white dark:bg-darkmode-600 rounded-lg shadow-lg w-full max-w-md mx-4 p-6 z-10 animate-modal-in">
            <div class="text-center">
              <Lucide icon="AlertTriangle" class="w-16 h-16 mx-auto text-danger" />
              <h3 class="mt-4 text-lg font-medium">Delete Product?</h3>
              <p class="mt-2 text-slate-500">
                Are you sure you want to delete <strong>{{ deletingProduct?.name }}</strong>?
                This action cannot be undone.
              </p>
            </div>
            <div class="mt-5 flex justify-center gap-3">
              <Button variant="outline-secondary" @click="showDeleteModal = false">Cancel</Button>
              <Button variant="danger" :disabled="productsStore.loading" @click="handleDelete">
                {{ productsStore.loading ? 'Deleting...' : 'Delete' }}
              </Button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Add/Edit Category Modal -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition-all duration-200 ease-out"
        leave-active-class="transition-all duration-150 ease-in"
        enter-from-class="opacity-0"
        leave-to-class="opacity-0"
      >
        <div v-if="showCategoryModal" class="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto p-4">
          <div class="fixed inset-0 bg-black/60" @click="showCategoryModal = false"></div>
          <div class="relative bg-white dark:bg-darkmode-600 rounded-lg shadow-lg w-full max-w-md p-6 z-10 animate-modal-in">
            <div class="flex items-center justify-between mb-5">
              <h3 class="text-lg font-medium">{{ editingCategory ? 'Edit' : 'Add' }} Category</h3>
              <button @click="showCategoryModal = false"><Lucide icon="X" class="w-5 h-5" /></button>
            </div>

            <Alert v-if="categoryFormError" variant="soft-danger" class="mb-5">{{ categoryFormError }}</Alert>

            <form @submit.prevent="handleSaveCategory">
              <div>
                <FormLabel>Category Name *</FormLabel>
                <FormInput v-model="categoryFormData.name" type="text" placeholder="e.g. Printing Services" />
              </div>

              <div class="mt-3">
                <FormLabel>Description</FormLabel>
                <FormTextarea v-model="categoryFormData.description" placeholder="Category description" rows="2" />
              </div>

              <div class="grid grid-cols-2 gap-4 mt-3">
                <div>
                  <FormLabel>Color</FormLabel>
                  <div class="flex items-center gap-2">
                    <input 
                      type="color" 
                      v-model="categoryFormData.color" 
                      class="w-10 h-10 rounded border border-slate-200 cursor-pointer"
                    />
                    <FormInput v-model="categoryFormData.color" type="text" class="flex-1" />
                  </div>
                </div>
                <div>
                  <FormLabel>Sort Order</FormLabel>
                  <FormInput v-model.number="categoryFormData.sort_order" type="number" min="0" />
                </div>
              </div>

              <div class="mt-3">
                <FormLabel>Status</FormLabel>
                <div class="flex items-center gap-4 mt-2">
                  <label class="flex items-center cursor-pointer">
                    <input type="radio" v-model="categoryFormData.is_active" :value="true" class="w-4 h-4" />
                    <span class="ml-2 text-sm">Active</span>
                  </label>
                  <label class="flex items-center cursor-pointer">
                    <input type="radio" v-model="categoryFormData.is_active" :value="false" class="w-4 h-4" />
                    <span class="ml-2 text-sm">Inactive</span>
                  </label>
                </div>
              </div>

              <div class="flex justify-end gap-3 mt-5">
                <Button type="button" variant="outline-secondary" @click="showCategoryModal = false">Cancel</Button>
                <Button type="submit" variant="primary" :disabled="categoriesStore.loading">
                  {{ categoriesStore.loading ? 'Saving...' : 'Save' }}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Delete Category Modal -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition-all duration-200 ease-out"
        leave-active-class="transition-all duration-150 ease-in"
        enter-from-class="opacity-0"
        leave-to-class="opacity-0"
      >
        <div v-if="showDeleteCategoryModal" class="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto">
          <div class="fixed inset-0 bg-black/60" @click="showDeleteCategoryModal = false"></div>
          <div class="relative bg-white dark:bg-darkmode-600 rounded-lg shadow-lg w-full max-w-md mx-4 p-6 z-10 animate-modal-in">
            <div class="text-center">
              <Lucide icon="AlertTriangle" class="w-16 h-16 mx-auto text-danger" />
              <h3 class="mt-4 text-lg font-medium">Delete Category?</h3>
              <p class="mt-2 text-slate-500">
                Are you sure you want to delete <strong>{{ deletingCategory?.name }}</strong>?
                Products in this category will become uncategorized.
              </p>
            </div>
            <div class="mt-5 flex justify-center gap-3">
              <Button variant="outline-secondary" @click="showDeleteCategoryModal = false">Cancel</Button>
              <Button variant="danger" :disabled="categoriesStore.loading" @click="handleDeleteCategory">
                {{ categoriesStore.loading ? 'Deleting...' : 'Delete' }}
              </Button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

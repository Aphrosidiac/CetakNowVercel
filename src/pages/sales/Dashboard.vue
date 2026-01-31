<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useRouter } from "vue-router";
import { useDocumentsStore } from "@/stores/documents";
import Button from "@/components/Base/Button";
import Lucide from "@/components/Base/Lucide";

const router = useRouter();
const documentsStore = useDocumentsStore();

const loading = ref(true);

onMounted(async () => {
  try {
    await documentsStore.fetchDocuments("invoice");
  } catch (err) {
    console.error("Error loading sales dashboard:", err);
  } finally {
    loading.value = false;
  }
});

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(amount);
};

const invoices = computed(() => documentsStore.documents);

const stats = computed(() => {
  const total = invoices.value.reduce((sum, inv) => sum + Number(inv.total_amount || 0), 0);
  const paid = invoices.value.filter((inv) => inv.status === "paid");
  const pending = invoices.value.filter((inv) => inv.status === "sent" || inv.status === "draft");
  const paidAmount = paid.reduce((sum, inv) => sum + Number(inv.total_amount || 0), 0);
  const pendingAmount = pending.reduce((sum, inv) => sum + Number(inv.total_amount || 0), 0);

  return {
    totalInvoices: invoices.value.length,
    totalAmount: total,
    paidCount: paid.length,
    paidAmount,
    pendingCount: pending.length,
    pendingAmount,
  };
});

const recentInvoices = computed(() => {
  return [...invoices.value]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 5);
});
</script>

<template>
  <div class="intro-y mt-8">
    <div class="flex items-center justify-between mb-5">
      <h2 class="text-lg font-medium">Sales Dashboard</h2>
      <div class="flex gap-2">
        <Button variant="primary" @click="router.push({ name: 'sales_invoice_create' })">
          <Lucide icon="Plus" class="w-4 h-4 mr-2" />
          New Invoice
        </Button>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin text-primary" />
    </div>

    <div v-else>
      <!-- Stats Cards -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-5">
        <div class="intro-y box p-5">
          <div class="flex items-center">
            <div class="w-12 h-12 rounded-full bg-primary flex items-center justify-center">
              <Lucide icon="FileText" class="w-6 h-6 text-white" />
            </div>
            <div class="ml-4">
              <div class="text-slate-500 text-sm">Total Invoices</div>
              <div class="text-xl font-bold mt-1">{{ stats.totalInvoices }}</div>
            </div>
          </div>
        </div>

        <div class="intro-y box p-5">
          <div class="flex items-center">
            <div class="w-12 h-12 rounded-full bg-success flex items-center justify-center">
              <Lucide icon="DollarSign" class="w-6 h-6 text-white" />
            </div>
            <div class="ml-4">
              <div class="text-slate-500 text-sm">Total Sales</div>
              <div class="text-xl font-bold mt-1">{{ formatCurrency(stats.totalAmount) }}</div>
            </div>
          </div>
        </div>

        <div class="intro-y box p-5">
          <div class="flex items-center">
            <div class="w-12 h-12 rounded-full bg-success flex items-center justify-center">
              <Lucide icon="CheckCircle" class="w-6 h-6 text-white" />
            </div>
            <div class="ml-4">
              <div class="text-slate-500 text-sm">Paid ({{ stats.paidCount }})</div>
              <div class="text-xl font-bold mt-1 text-success">{{ formatCurrency(stats.paidAmount) }}</div>
            </div>
          </div>
        </div>

        <div class="intro-y box p-5">
          <div class="flex items-center">
            <div class="w-12 h-12 rounded-full bg-warning flex items-center justify-center">
              <Lucide icon="Clock" class="w-6 h-6 text-white" />
            </div>
            <div class="ml-4">
              <div class="text-slate-500 text-sm">Pending ({{ stats.pendingCount }})</div>
              <div class="text-xl font-bold mt-1 text-warning">{{ formatCurrency(stats.pendingAmount) }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Recent Invoices -->
      <div class="intro-y box p-5">
        <div class="flex items-center justify-between mb-4">
          <h3 class="font-medium text-lg">Recent Invoices</h3>
          <Button variant="outline-secondary" size="sm" @click="router.push({ name: 'sales_invoices' })">
            View All
          </Button>
        </div>

        <div v-if="recentInvoices.length === 0" class="text-center py-8 text-slate-500">
          <Lucide icon="FileText" class="w-12 h-12 mx-auto mb-2" />
          <p>No invoices yet</p>
          <Button variant="primary" size="sm" class="mt-2" @click="router.push({ name: 'sales_invoice_create' })">
            Create First Invoice
          </Button>
        </div>

        <div v-else class="overflow-x-auto">
          <table class="w-full text-left">
            <thead>
              <tr class="border-b border-slate-200">
                <th class="px-4 py-3 font-medium">Invoice #</th>
                <th class="px-4 py-3 font-medium">Customer</th>
                <th class="px-4 py-3 font-medium text-right">Amount</th>
                <th class="px-4 py-3 font-medium">Status</th>
                <th class="px-4 py-3 font-medium">Date</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="invoice in recentInvoices"
                :key="invoice.id"
                class="border-b border-slate-100 hover:bg-slate-50 cursor-pointer"
                @click="router.push({ name: 'sales_invoice_view', params: { id: invoice.id } })"
              >
                <td class="px-4 py-3 font-mono text-sm">{{ invoice.document_number }}</td>
                <td class="px-4 py-3">{{ invoice.customer?.company_name || "-" }}</td>
                <td class="px-4 py-3 text-right font-medium">{{ formatCurrency(invoice.total_amount || 0) }}</td>
                <td class="px-4 py-3">
                  <span
                    :class="[
                      'px-2 py-1 rounded-full text-xs font-medium capitalize',
                      invoice.status === 'paid' ? 'bg-green-100 text-green-700' :
                      invoice.status === 'sent' ? 'bg-blue-100 text-blue-700' :
                      invoice.status === 'draft' ? 'bg-slate-100 text-slate-700' :
                      'bg-yellow-100 text-yellow-700'
                    ]"
                  >
                    {{ invoice.status }}
                  </span>
                </td>
                <td class="px-4 py-3 text-sm text-slate-500">
                  {{ new Date(invoice.created_at).toLocaleDateString() }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Quick Actions -->
      <div class="intro-y box p-5 mt-5">
        <h3 class="font-medium text-lg mb-4">Quick Actions</h3>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Button
            variant="outline-primary"
            class="flex flex-col items-center py-4 h-auto"
            @click="router.push({ name: 'sales_invoice_create' })"
          >
            <Lucide icon="Plus" class="w-6 h-6 mb-2" />
            <span class="text-xs">New Invoice</span>
          </Button>
          <Button
            variant="outline-primary"
            class="flex flex-col items-center py-4 h-auto"
            @click="router.push({ name: 'sales_invoices' })"
          >
            <Lucide icon="FileText" class="w-6 h-6 mb-2" />
            <span class="text-xs">All Invoices</span>
          </Button>
          <Button
            variant="outline-primary"
            class="flex flex-col items-center py-4 h-auto"
            @click="router.push({ name: 'customers' })"
          >
            <Lucide icon="Users" class="w-6 h-6 mb-2" />
            <span class="text-xs">Customers</span>
          </Button>
          <Button
            variant="outline-primary"
            class="flex flex-col items-center py-4 h-auto"
            @click="router.push({ name: 'products' })"
          >
            <Lucide icon="Package" class="w-6 h-6 mb-2" />
            <span class="text-xs">Products</span>
          </Button>
        </div>
      </div>
    </div>
  </div>
</template>

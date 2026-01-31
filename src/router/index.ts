import { createRouter, createWebHistory } from "vue-router";
import { useAuthStore } from "@/stores/auth";

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: "/",
      component: () => import("@/layouts/MainLayout.vue"),
      meta: { requiresAuth: true },
      children: [
        {
          path: "",
          name: "dashboard",
          component: () => import("@/pages/Dashboard.vue"),
        },
        {
          path: "profile",
          name: "profile",
          component: () => import("@/pages/Profile.vue"),
        },
        {
          path: "users",
          name: "users",
          component: () => import("@/pages/Users.vue"),
          meta: { adminOnly: true },
        },
        {
          path: "departments",
          name: "departments",
          component: () => import("@/pages/Departments.vue"),
          meta: { adminOnly: true },
        },
        {
          path: "positions",
          name: "positions",
          component: () => import("@/pages/Positions.vue"),
          meta: { adminOnly: true },
        },
        {
          path: "roles",
          name: "roles",
          component: () => import("@/pages/Roles.vue"),
          meta: { adminOnly: true },
        },
        {
          path: "permissions",
          name: "permissions",
          component: () => import("@/pages/Permissions.vue"),
          meta: { adminOnly: true },
        },
        // Control Panel
        {
          path: "general-settings",
          name: "general_settings",
          component: () => import("@/pages/GeneralSettings.vue"),
          meta: { adminOnly: true },
        },
        {
          path: "company-settings",
          name: "company_settings",
          component: () => import("@/pages/CompanySettings.vue"),
          meta: { adminOnly: true },
        },
        {
          path: "document-settings",
          name: "document_settings",
          component: () => import("@/pages/DocumentSettings.vue"),
          meta: { adminOnly: true },
        },
        // Customers
        {
          path: "customers",
          name: "customers",
          component: () => import("@/pages/Customers.vue"),
        },
        // Products
        {
          path: "products",
          name: "products",
          component: () => import("@/pages/Products.vue"),
        },
        // Quotations
        {
          path: "quotations",
          name: "quotations",
          component: () => import("@/pages/Documents.vue"),
          meta: { documentType: "quotation" },
        },
        {
          path: "quotations/new",
          name: "quotation-create",
          component: () => import("@/pages/DocumentForm.vue"),
          meta: { documentType: "quotation" },
        },
        {
          path: "quotations/:id",
          name: "quotation-view",
          component: () => import("@/pages/DocumentView.vue"),
          meta: { documentType: "quotation" },
        },
        {
          path: "quotations/:id/edit",
          name: "quotation-edit",
          component: () => import("@/pages/DocumentForm.vue"),
          meta: { documentType: "quotation" },
        },
        // Invoices
        {
          path: "invoices",
          name: "invoices",
          component: () => import("@/pages/Documents.vue"),
          meta: { documentType: "invoice" },
        },
        {
          path: "invoices/new",
          name: "invoice-create",
          component: () => import("@/pages/DocumentForm.vue"),
          meta: { documentType: "invoice" },
        },
        {
          path: "invoices/:id",
          name: "invoice-view",
          component: () => import("@/pages/DocumentView.vue"),
          meta: { documentType: "invoice" },
        },
        {
          path: "invoices/:id/edit",
          name: "invoice-edit",
          component: () => import("@/pages/DocumentForm.vue"),
          meta: { documentType: "invoice" },
        },
        // Purchase Orders
        {
          path: "purchase-orders",
          name: "purchase_orders",
          component: () => import("@/pages/Documents.vue"),
          meta: { documentType: "purchase_order" },
        },
        {
          path: "purchase-orders/new",
          name: "purchase_order-create",
          component: () => import("@/pages/DocumentForm.vue"),
          meta: { documentType: "purchase_order" },
        },
        {
          path: "purchase-orders/:id",
          name: "purchase_order-view",
          component: () => import("@/pages/DocumentView.vue"),
          meta: { documentType: "purchase_order" },
        },
        {
          path: "purchase-orders/:id/edit",
          name: "purchase_order-edit",
          component: () => import("@/pages/DocumentForm.vue"),
          meta: { documentType: "purchase_order" },
        },
        // Receipts
        {
          path: "receipts",
          name: "receipts",
          component: () => import("@/pages/Documents.vue"),
          meta: { documentType: "receipt" },
        },
        {
          path: "receipts/new",
          name: "receipt-create",
          component: () => import("@/pages/DocumentForm.vue"),
          meta: { documentType: "receipt" },
        },
        {
          path: "receipts/:id",
          name: "receipt-view",
          component: () => import("@/pages/DocumentView.vue"),
          meta: { documentType: "receipt" },
        },
        {
          path: "receipts/:id/edit",
          name: "receipt-edit",
          component: () => import("@/pages/DocumentForm.vue"),
          meta: { documentType: "receipt" },
        },
        // Delivery Orders
        {
          path: "delivery-orders",
          name: "delivery_orders",
          component: () => import("@/pages/Documents.vue"),
          meta: { documentType: "delivery_order" },
        },
        {
          path: "delivery-orders/new",
          name: "delivery_order-create",
          component: () => import("@/pages/DocumentForm.vue"),
          meta: { documentType: "delivery_order" },
        },
        {
          path: "delivery-orders/:id",
          name: "delivery_order-view",
          component: () => import("@/pages/DocumentView.vue"),
          meta: { documentType: "delivery_order" },
        },
        {
          path: "delivery-orders/:id/edit",
          name: "delivery_order-edit",
          component: () => import("@/pages/DocumentForm.vue"),
          meta: { documentType: "delivery_order" },
        },
        // E-Invoices (Malaysia MyInvois)
        {
          path: "e-invoices",
          name: "e_invoices",
          component: () => import("@/pages/EInvoices.vue"),
        },
        {
          path: "e-invoices/new",
          name: "e_invoice-create",
          component: () => import("@/pages/EInvoiceForm.vue"),
        },
        {
          path: "e-invoices/:id",
          name: "e_invoice-view",
          component: () => import("@/pages/EInvoiceView.vue"),
        },
        {
          path: "e-invoices/:id/edit",
          name: "e_invoice-edit",
          component: () => import("@/pages/EInvoiceForm.vue"),
        },
        // Production Department
        {
          path: "production/machine-status",
          name: "machine_status",
          component: () => import("@/pages/production/MachineStatus.vue"),
          meta: { requiresDepartment: "Production" },
        },
        {
          path: "machine/:code",
          name: "machine_update",
          component: () => import("@/pages/production/MachineUpdate.vue"),
          // No department restriction - any logged in user can update machines via QR
        },
        {
          path: "production/jobs",
          name: "job_list",
          component: () => import("@/pages/production/JobList.vue"),
          meta: { requiresDepartment: "Production" },
        },
        {
          path: "production/jobs/new",
          name: "job_create",
          component: () => import("@/pages/production/JobForm.vue"),
          meta: { requiresDepartment: "Production" },
        },
        {
          path: "production/jobs/:id/edit",
          name: "job_edit",
          component: () => import("@/pages/production/JobForm.vue"),
          meta: { requiresDepartment: "Production" },
        },
        {
          path: "production/machine-areas",
          name: "machine_areas",
          component: () => import("@/pages/production/MachineAreas.vue"),
          meta: { requiresDepartment: "Production" },
        },
        {
          path: "production/monitoring",
          name: "monitoring",
          component: () => import("@/pages/production/Monitoring.vue"),
          meta: { requiresDepartment: "Production" },
        },
        {
          path: "production/stock",
          name: "stock_management",
          component: () => import("@/pages/production/StockManagement.vue"),
          meta: { requiresDepartment: "Production" },
        },
        {
          path: "production/stock/entry",
          name: "stock_entry",
          component: () => import("@/pages/production/StockEntry.vue"),
          meta: { requiresDepartment: "Production" },
        },
        {
          path: "production/stock/:id/label",
          name: "stock_label",
          component: () => import("@/pages/production/StockLabel.vue"),
          meta: { requiresDepartment: "Production" },
        },
        {
          path: "production/machines/:id/label",
          name: "machine_label",
          component: () => import("@/pages/production/MachineLabel.vue"),
          meta: { requiresDepartment: "Production" },
        },
        {
          path: "production/suppliers",
          name: "suppliers",
          component: () => import("@/pages/production/Suppliers.vue"),
          meta: { requiresDepartment: "Production" },
        },
        {
          path: "production/stock-history",
          name: "stock_history",
          component: () => import("@/pages/production/StockHistory.vue"),
          meta: { requiresDepartment: "Production" },
        },
        // POS Routes (Sales department)
        {
          path: "pos/terminal",
          name: "pos_terminal",
          component: () => import("@/pages/pos/Terminal.vue"),
          meta: { requiresDepartment: "Sales" },
        },
        {
          path: "pos/sales",
          name: "pos_sales",
          component: () => import("@/pages/pos/SalesHistory.vue"),
          meta: { requiresDepartment: "Sales" },
        },
        {
          path: "pos/sales/:id",
          name: "pos_transaction_detail",
          component: () => import("@/pages/pos/TransactionDetail.vue"),
          meta: { requiresDepartment: "Sales" },
        },
        {
          path: "pos/daily-summary",
          name: "pos_daily_summary",
          component: () => import("@/pages/pos/DailySummary.vue"),
          meta: { requiresDepartment: "Sales" },
        },
        {
          path: "pos/settings",
          name: "pos_settings",
          component: () => import("@/pages/pos/Settings.vue"),
          meta: { requiresDepartment: "Sales" },
        },
        // Finance Department Routes
        {
          path: "finance",
          name: "finance_dashboard",
          component: () => import("@/pages/finance/Dashboard.vue"),
        },
        {
          path: "finance/suppliers",
          name: "finance_suppliers",
          component: () => import("@/pages/finance/Suppliers.vue"),
        },
        {
          path: "finance/expenses",
          name: "finance_expenses",
          component: () => import("@/pages/finance/Expenses.vue"),
        },
        {
          path: "finance/payroll",
          name: "finance_payroll",
          component: () => import("@/pages/finance/Payroll.vue"),
        },
        {
          path: "finance/cash-book",
          name: "finance_cash_book",
          component: () => import("@/pages/finance/CashBook.vue"),
        },
        {
          path: "finance/bank-accounts",
          name: "finance_bank_accounts",
          component: () => import("@/pages/finance/BankAccounts.vue"),
        },
        {
          path: "finance/bank-statements",
          name: "finance_bank_statements",
          component: () => import("@/pages/finance/BankStatements.vue"),
        },
        {
          path: "finance/credit-notes",
          name: "finance_credit_notes",
          component: () => import("@/pages/finance/CreditNotes.vue"),
        },
        {
          path: "finance/staff-claims",
          name: "finance_staff_claims",
          component: () => import("@/pages/finance/StaffClaims.vue"),
        },
        {
          path: "finance/payment-followup",
          name: "finance_payment_followup",
          component: () => import("@/pages/finance/PaymentFollowup.vue"),
        },
        {
          path: "finance/reports",
          name: "finance_reports",
          component: () => import("@/pages/finance/Reports.vue"),
        },
        // Finance Purchase Orders (same as Documents PO)
        {
          path: "finance/purchase-orders",
          name: "finance_purchase_orders",
          component: () => import("@/pages/Documents.vue"),
          meta: { documentType: "purchase_order" },
        },
        {
          path: "finance/purchase-orders/new",
          name: "finance_purchase_order-create",
          component: () => import("@/pages/DocumentForm.vue"),
          meta: { documentType: "purchase_order" },
        },
        {
          path: "finance/purchase-orders/:id",
          name: "finance_purchase_order-view",
          component: () => import("@/pages/DocumentView.vue"),
          meta: { documentType: "purchase_order" },
        },
        {
          path: "finance/purchase-orders/:id/edit",
          name: "finance_purchase_order-edit",
          component: () => import("@/pages/DocumentForm.vue"),
          meta: { documentType: "purchase_order" },
        },
        // Sales Department Routes
        {
          path: "sales",
          name: "sales_dashboard",
          component: () => import("@/pages/sales/Dashboard.vue"),
          meta: { requiresDepartment: "Sales" },
        },
        {
          path: "sales/invoices",
          name: "sales_invoices",
          component: () => import("@/pages/Documents.vue"),
          meta: { documentType: "invoice", requiresDepartment: "Sales" },
        },
        {
          path: "sales/invoices/new",
          name: "sales_invoice_create",
          component: () => import("@/pages/DocumentForm.vue"),
          meta: { documentType: "invoice", requiresDepartment: "Sales" },
        },
        {
          path: "sales/invoices/:id",
          name: "sales_invoice_view",
          component: () => import("@/pages/DocumentView.vue"),
          meta: { documentType: "invoice", requiresDepartment: "Sales" },
        },
        {
          path: "sales/invoices/:id/edit",
          name: "sales_invoice_edit",
          component: () => import("@/pages/DocumentForm.vue"),
          meta: { documentType: "invoice", requiresDepartment: "Sales" },
        },
        // Staff Section Routes (accessible to all authenticated users)
        {
          path: "staff/id-card",
          name: "staff_id_card",
          component: () => import("@/pages/staff/MyIdCard.vue"),
        },
        {
          path: "staff/claims",
          name: "staff_my_claims",
          component: () => import("@/pages/staff/MyClaims.vue"),
        },
        {
          path: "staff/benefits",
          name: "staff_my_benefits",
          component: () => import("@/pages/staff/MyBenefits.vue"),
        },
        {
          path: "staff/leave",
          name: "staff_my_leave",
          component: () => import("@/pages/staff/MyLeave.vue"),
        },
        {
          path: "staff/overtime",
          name: "staff_my_overtime",
          component: () => import("@/pages/staff/MyOvertime.vue"),
        },
        {
          path: "staff/calendar",
          name: "staff_calendar",
          component: () => import("@/pages/staff/Calendar.vue"),
        },
        {
          path: "staff/attendance",
          name: "staff_attendance",
          component: () => import("@/pages/staff/Attendance.vue"),
        },
        // Human Resources Department Routes
        {
          path: "hr",
          name: "hr_dashboard",
          component: () => import("@/pages/hr/Dashboard.vue"),
          meta: { requiresDepartment: "Human Resources" },
        },
        {
          path: "hr/leave",
          name: "hr_leave_management",
          component: () => import("@/pages/hr/LeaveManagement.vue"),
          meta: { requiresDepartment: "Human Resources" },
        },
        {
          path: "hr/overtime",
          name: "hr_ot_management",
          component: () => import("@/pages/hr/OTManagement.vue"),
          meta: { requiresDepartment: "Human Resources" },
        },
        {
          path: "hr/benefits",
          name: "hr_benefits_management",
          component: () => import("@/pages/hr/BenefitsManagement.vue"),
          meta: { requiresDepartment: "Human Resources" },
        },
        {
          path: "hr/balances",
          name: "hr_staff_balances",
          component: () => import("@/pages/hr/StaffBalances.vue"),
          meta: { requiresDepartment: "Human Resources" },
        },
        {
          path: "hr/calendar",
          name: "hr_calendar_management",
          component: () => import("@/pages/hr/CalendarManagement.vue"),
          meta: { requiresDepartment: "Human Resources" },
        },
        {
          path: "hr/attendance",
          name: "hr_attendance_management",
          component: () => import("@/pages/hr/AttendanceManagement.vue"),
          meta: { requiresDepartment: "Human Resources" },
        },
        {
          path: "hr/staff-claims",
          name: "hr_staff_claims",
          component: () => import("@/pages/hr/StaffClaims.vue"),
          meta: { requiresDepartment: "Human Resources" },
        },
        // Design Department Routes
        {
          path: "design",
          name: "design_dashboard",
          component: () => import("@/pages/design/Dashboard.vue"),
          meta: { requiresDepartment: "Design" },
        },
        {
          path: "design/jobs",
          name: "design_jobs",
          component: () => import("@/pages/design/DesignJobs.vue"),
          meta: { requiresDepartment: "Design" },
        },
        {
          path: "design/my-jobs",
          name: "design_my_jobs",
          component: () => import("@/pages/design/MyJobs.vue"),
          meta: { requiresDepartment: "Design" },
        },
      ],
    },
    {
      path: "/login",
      name: "login",
      component: () => import("@/pages/Login.vue"),
      meta: { requiresGuest: true },
    },
    {
      path: "/register",
      name: "register",
      component: () => import("@/pages/Register.vue"),
      meta: { requiresGuest: true },
    },
    {
      path: "/forgot-password",
      name: "forgot-password",
      component: () => import("@/pages/ForgotPassword.vue"),
      meta: { requiresGuest: true },
    },
    {
      path: "/reset-password",
      name: "reset-password",
      component: () => import("@/pages/ResetPassword.vue"),
    },
    {
      path: "/production/monitoring/display",
      name: "monitoring-display",
      component: () => import("@/pages/production/MonitoringDisplay.vue"),
      meta: { requiresAuth: true },
    },
    {
      path: "/terms-and-conditions",
      name: "terms-and-conditions",
      component: () => import("@/pages/TermsAndConditions.vue"),
    },
    {
      path: "/privacy-policy",
      name: "privacy-policy",
      component: () => import("@/pages/PrivacyPolicy.vue"),
    },
  ],
});

router.beforeEach(async (to, _from, next) => {
  const authStore = useAuthStore();

  // Wait for auth to initialize
  if (authStore.loading) {
    await authStore.initialize();
  }

  // Allow reset-password page regardless of auth state (for password recovery flow)
  if (to.name === "reset-password") {
    next();
    return;
  }

  const requiresAuth = to.matched.some((record) => record.meta.requiresAuth);
  const requiresGuest = to.matched.some((record) => record.meta.requiresGuest);
  const adminOnly = to.matched.some((record) => record.meta.adminOnly);
  const requiresDepartment = to.matched.find((record) => record.meta.requiresDepartment)?.meta.requiresDepartment as string | undefined;

  if (requiresAuth && !authStore.isAuthenticated) {
    next({ name: "login" });
  } else if (requiresGuest && authStore.isAuthenticated) {
    next({ name: "dashboard" });
  } else if (requiresAuth && authStore.isAuthenticated) {
    // Check if profile is complete - redirect to profile page if not
    // Allow access to profile page even if profile is incomplete
    if (!authStore.isProfileComplete && to.name !== "profile") {
      next({ name: "profile" });
      return;
    }

    if (adminOnly && !authStore.isAdmin) {
      // Non-admin trying to access admin-only route
      next({ name: "dashboard" });
    } else if (requiresDepartment && !authStore.isAdmin) {
      // Check if user belongs to the required department (admins can access all)
      const userDepartment = authStore.userDepartmentName;
      if (!userDepartment || userDepartment.toLowerCase() !== requiresDepartment.toLowerCase()) {
        next({ name: "dashboard" });
      } else if (to.name) {
        // Check if user can access this route based on permissions
        const canAccess = authStore.canAccess(to.name as string);
        if (!canAccess) {
          next({ name: "dashboard" });
        } else {
          next();
        }
      } else {
        next();
      }
    } else if (to.name) {
      // Check if user can access this route based on permissions
      const canAccess = authStore.canAccess(to.name as string);
      if (!canAccess) {
        next({ name: "dashboard" });
      } else {
        next();
      }
    } else {
      next();
    }
  } else {
    next();
  }
});

export default router;

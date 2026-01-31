import { type LucideProps } from "@/components/Base/Lucide/Lucide.vue";
import { defineStore } from "pinia";
import { useAuthStore } from "./auth";
import { useDepartmentsStore } from "./departments";

export interface Menu {
  icon: LucideProps["icon"];
  title: string;
  pageName?: string;
  subMenu?: Menu[];
  ignore?: boolean;
  adminOnly?: boolean;
  departmentName?: string; // Menu visible to users in this department
  allUsers?: boolean; // Menu visible to all authenticated users
}

export interface MenuState {
  menuValue: Array<Menu | "divider">;
}

// Full side menu configuration for CetakNow
// adminOnly: true means only admins can see this menu
const allMenus: Array<Menu | "divider"> = [
  {
    icon: "Home",
    pageName: "dashboard",
    title: "Dashboard",
  },
  "divider",
  {
    icon: "Users2",
    pageName: "customers",
    title: "Customers",
  },
  {
    icon: "Package",
    pageName: "products",
    title: "Products",
  },
  {
    icon: "FileText",
    title: "Documents",
    subMenu: [
      {
        icon: "FileEdit",
        pageName: "quotations",
        title: "Quotations",
      },
      {
        icon: "Receipt",
        pageName: "invoices",
        title: "Invoices",
      },
      {
        icon: "ClipboardList",
        pageName: "purchase_orders",
        title: "Purchase Orders",
      },
      {
        icon: "FileCheck",
        pageName: "receipts",
        title: "Receipts",
      },
      {
        icon: "Truck",
        pageName: "delivery_orders",
        title: "Delivery Orders",
      },
      {
        icon: "FileDigit",
        pageName: "e_invoices",
        title: "E-Invoice",
      },
    ],
  },
  {
    icon: "Factory",
    title: "Production",
    departmentName: "Production", // Link to Production department
    subMenu: [
      {
        icon: "Monitor",
        pageName: "machine_status",
        title: "Machine Status",
      },
      {
        icon: "ClipboardList",
        pageName: "job_list",
        title: "Job List",
      },
      {
        icon: "LayoutGrid",
        pageName: "machine_areas",
        title: "Machine Areas",
      },
      {
        icon: "Activity",
        pageName: "monitoring",
        title: "Monitoring",
      },
      {
        icon: "Package",
        pageName: "stock_management",
        title: "Stock Management",
      },
      {
        icon: "PackagePlus",
        pageName: "stock_entry",
        title: "Stock Entry",
      },
      {
        icon: "Building2",
        pageName: "suppliers",
        title: "Suppliers",
      },
      {
        icon: "History",
        pageName: "stock_history",
        title: "Stock History",
      },
    ],
  },
  {
    icon: "ShoppingCart",
    title: "POS",
    departmentName: "Sales", // Link to Sales department
    subMenu: [
      {
        icon: "Monitor",
        pageName: "pos_terminal",
        title: "Terminal",
      },
      {
        icon: "Receipt",
        pageName: "pos_sales",
        title: "Sales History",
      },
      {
        icon: "CalendarDays",
        pageName: "pos_daily_summary",
        title: "Summary",
      },
      {
        icon: "Settings",
        pageName: "pos_settings",
        title: "Settings",
      },
    ],
  },
  {
    icon: "Landmark",
    title: "Finance",
    departmentName: "Finance",
    subMenu: [
      {
        icon: "LayoutDashboard",
        pageName: "finance_dashboard",
        title: "Dashboard",
      },
      {
        icon: "Building2",
        pageName: "finance_suppliers",
        title: "Suppliers",
      },
      {
        icon: "ClipboardList",
        pageName: "finance_purchase_orders",
        title: "Purchase Orders",
      },
      {
        icon: "Receipt",
        pageName: "finance_expenses",
        title: "Expenses",
      },
      {
        icon: "Wallet",
        pageName: "finance_payroll",
        title: "Payroll",
      },
      {
        icon: "BookOpen",
        pageName: "finance_cash_book",
        title: "Cash Book",
      },
      {
        icon: "CreditCard",
        pageName: "finance_bank_accounts",
        title: "Bank Accounts",
      },
      {
        icon: "FileSpreadsheet",
        pageName: "finance_bank_statements",
        title: "Bank Statements",
      },
      {
        icon: "RotateCcw",
        pageName: "finance_credit_notes",
        title: "Credit Notes",
      },
      {
        icon: "UserCheck",
        pageName: "finance_staff_claims",
        title: "Staff Claims",
      },
      {
        icon: "Bell",
        pageName: "finance_payment_followup",
        title: "Payment Follow-up",
      },
      {
        icon: "BarChart3",
        pageName: "finance_reports",
        title: "Reports",
      },
    ],
  },
  {
    icon: "TrendingUp",
    title: "Sales",
    departmentName: "Sales",
    subMenu: [
      {
        icon: "LayoutDashboard",
        pageName: "sales_dashboard",
        title: "Dashboard",
      },
      {
        icon: "FileText",
        pageName: "sales_invoices",
        title: "Invoices",
      },
    ],
  },
  {
    icon: "Palette",
    title: "Design",
    departmentName: "Design",
    subMenu: [
      {
        icon: "LayoutDashboard",
        pageName: "design_dashboard",
        title: "Dashboard",
      },
      {
        icon: "Layers",
        pageName: "design_jobs",
        title: "Design Jobs",
      },
      {
        icon: "Briefcase",
        pageName: "design_my_jobs",
        title: "My Jobs",
      },
    ],
  },
  {
    icon: "Users2",
    title: "Human Resources",
    departmentName: "Human Resources",
    subMenu: [
      {
        icon: "LayoutDashboard",
        pageName: "hr_dashboard",
        title: "Dashboard",
      },
      {
        icon: "Calendar",
        pageName: "hr_leave_management",
        title: "Leave Management",
      },
      {
        icon: "Clock",
        pageName: "hr_ot_management",
        title: "OT Management",
      },
      {
        icon: "Heart",
        pageName: "hr_benefits_management",
        title: "Benefits",
      },
      {
        icon: "Wallet",
        pageName: "hr_staff_balances",
        title: "Staff Balances",
      },
      {
        icon: "CalendarDays",
        pageName: "hr_calendar_management",
        title: "Calendar",
      },
      {
        icon: "UserCheck",
        pageName: "hr_attendance_management",
        title: "Attendance",
      },
      {
        icon: "Receipt",
        pageName: "hr_staff_claims",
        title: "Staff Claims",
      },
    ],
  },
  "divider",
  {
    icon: "UserCircle",
    title: "Staff",
    allUsers: true, // Accessible to all authenticated users
    subMenu: [
      {
        icon: "CreditCard",
        pageName: "staff_id_card",
        title: "My ID Card",
      },
      {
        icon: "Receipt",
        pageName: "staff_my_claims",
        title: "My Claims",
      },
      {
        icon: "Heart",
        pageName: "staff_my_benefits",
        title: "My Benefits",
      },
      {
        icon: "Calendar",
        pageName: "staff_my_leave",
        title: "My Leave",
      },
      {
        icon: "Clock",
        pageName: "staff_my_overtime",
        title: "My Overtime",
      },
      {
        icon: "CalendarDays",
        pageName: "staff_calendar",
        title: "Calendar",
      },
      {
        icon: "UserCheck",
        pageName: "staff_attendance",
        title: "Attendance",
      },
    ],
  },
  "divider",
  {
    icon: "Users",
    title: "User Profile",
    adminOnly: true,
    subMenu: [
      {
        icon: "User",
        pageName: "users",
        title: "Users",
      },
      {
        icon: "Building2",
        pageName: "departments",
        title: "Departments",
      },
      {
        icon: "Briefcase",
        pageName: "positions",
        title: "Positions",
      },
      {
        icon: "Crown",
        pageName: "roles",
        title: "Roles",
      },
      {
        icon: "Shield",
        pageName: "permissions",
        title: "Permissions",
      },
    ],
  },
  "divider",
  {
    icon: "Settings",
    title: "Control Panel",
    adminOnly: true,
    subMenu: [
      {
        icon: "Building2",
        pageName: "company_settings",
        title: "Company Details",
      },
      {
        icon: "FileText",
        pageName: "document_settings",
        title: "Documents",
      },
      {
        icon: "Sliders",
        pageName: "general_settings",
        title: "General",
      },
    ],
  },
];

export const useMenuStore = defineStore("menu", {
  state: (): MenuState => ({
    menuValue: [],
  }),
  getters: {
    menu() {
      return (role?: string, isImpersonating?: boolean) => {
        const authStore = useAuthStore();
        const departmentsStore = useDepartmentsStore();

        // Get user's department name
        const userDepartmentId = authStore.profile?.department_id;
        let userDepartmentName: string | null = null;
        if (userDepartmentId) {
          const dept = departmentsStore.departments.find(d => d.id === userDepartmentId);
          userDepartmentName = dept?.name || null;
        }

        // Filter menus based on user role and permissions
        const filteredMenus: Array<Menu | "divider"> = [];
        let lastWasDivider = true; // Prevent leading dividers

        for (const item of allMenus) {
          if (item === "divider") {
            // Only add divider if last item wasn't a divider
            if (!lastWasDivider && filteredMenus.length > 0) {
              filteredMenus.push(item);
              lastWasDivider = true;
            }
          } else {
            let canAccess = false;

            // Admins can access everything
            if (authStore.isAdmin) {
              canAccess = true;
            }
            // Menu accessible to all authenticated users (e.g., Staff section)
            else if (item.allUsers) {
              canAccess = true;
            }
            // Check if menu is department-specific
            else if (item.departmentName) {
              // User can access if they're in the same department
              canAccess = userDepartmentName?.toLowerCase() === item.departmentName.toLowerCase();
            }
            // Admin-only menus
            else if (item.adminOnly) {
              canAccess = false; // Already handled by isAdmin check above
            }
            // Regular menu - check canAccess
            else {
              canAccess = authStore.canAccess(item.pageName || "");
            }

            if (canAccess) {
              // If item has submenus, filter them too based on department or permissions
              if (item.subMenu && item.subMenu.length > 0) {
                const filteredSubMenu: Menu[] = [];
                for (const subItem of item.subMenu) {
                  let subCanAccess = false;
                  
                  if (authStore.isAdmin) {
                    subCanAccess = true;
                  } else if (item.allUsers) {
                    // If parent has allUsers, submenus inherit access
                    subCanAccess = true;
                  } else if (item.departmentName) {
                    // If parent has departmentName, submenus inherit access
                    subCanAccess = userDepartmentName?.toLowerCase() === item.departmentName.toLowerCase();
                  } else {
                    subCanAccess = authStore.canAccess(subItem.pageName || "");
                  }
                  
                  if (subCanAccess) {
                    filteredSubMenu.push(subItem);
                  }
                }
                
                // Only add parent if it has accessible submenus
                if (filteredSubMenu.length > 0) {
                  filteredMenus.push({ ...item, subMenu: filteredSubMenu });
                  lastWasDivider = false;
                }
              } else {
                filteredMenus.push(item);
                lastWasDivider = false;
              }
            }
          }
        }

        // Remove trailing divider
        if (filteredMenus.length > 0 && filteredMenus[filteredMenus.length - 1] === "divider") {
          filteredMenus.pop();
        }

        return filteredMenus;
      };
    },
  },
});

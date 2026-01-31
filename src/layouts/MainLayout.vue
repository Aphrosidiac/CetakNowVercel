<script setup lang="ts">
import "@/assets/css/themes/rubick/side-nav.css";
import { useRoute, useRouter } from "vue-router";
import Lucide from "@/components/Base/Lucide";
import TopBar from "@/components/TopBar";
import MobileMenu from "@/components/MobileMenu";
import ImpersonationBanner from "@/components/ImpersonationBanner.vue";
import { useMenuStore } from "@/stores/menu";
import { useAuthStore } from "@/stores/auth";
import {
  type ProvideForceActiveMenu,
  forceActiveMenu,
  type Route,
  type FormattedMenu,
  nestedMenu,
  linkTo,
  enter,
  leave,
} from "./side-menu";
import { watch, reactive, ref, computed, onMounted, provide } from "vue";

const route: Route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
let formattedMenu = reactive<Array<FormattedMenu | "divider">>([]);
const setFormattedMenu = (
  computedFormattedMenu: Array<FormattedMenu | "divider">
) => {
  // Clear existing items first
  formattedMenu.length = 0;
  // Then add new items
  formattedMenu.push(...computedFormattedMenu);
};
const menuStore = useMenuStore();
// Include authStore dependencies to make menu reactive to role/impersonation changes
const menu = computed(() => {
  // Pass role and impersonation state to trigger reactivity
  const role = authStore.profile?.role;
  const isImpersonating = authStore.isImpersonating;
  return nestedMenu(menuStore.menu(role, isImpersonating), route);
});
const windowWidth = ref(window.innerWidth);

// Sidebar collapse state
const isSidebarCollapsed = ref(false);

const toggleSidebar = () => {
  isSidebarCollapsed.value = !isSidebarCollapsed.value;
  localStorage.setItem('sidebarCollapsed', String(isSidebarCollapsed.value));
};

provide<ProvideForceActiveMenu>("forceActiveMenu", (pageName: string) => {
  forceActiveMenu(route, pageName);
  setFormattedMenu(menu.value);
});

watch(menu, () => {
  setFormattedMenu(menu.value);
});

// Watch for impersonation changes to refresh menu
watch(
  () => [authStore.isImpersonating, authStore.profile?.role],
  () => {
    // Impersonation/role changed, refreshing menu
    setFormattedMenu(menu.value);
  },
  { immediate: true }
);

watch(
  computed(() => route.path),
  () => {
    delete route.forceActiveMenu;
  }
);

onMounted(() => {
  setFormattedMenu(menu.value);

  // Restore sidebar state from localStorage
  const savedState = localStorage.getItem('sidebarCollapsed');
  if (savedState !== null) {
    isSidebarCollapsed.value = savedState === 'true';
  }

  window.addEventListener("resize", () => {
    windowWidth.value = window.innerWidth;
  });
});

const handleLogout = async () => {
  await authStore.signOut();
  router.push({ name: "login" });
};
</script>

<template>
  <div
    :class="[
      'rubick px-5 sm:px-8 py-5',
      `before:content-[''] before:bg-gradient-to-b before:from-theme-1 before:to-theme-2 dark:before:from-darkmode-800 dark:before:to-darkmode-800 before:fixed before:inset-0 before:z-[-1]`,
    ]"
  >
    <MobileMenu />
    <div class="mt-[4.7rem] flex md:mt-0">
      <!-- BEGIN: Side Menu -->
      <nav
        class="side-nav relative hidden overflow-x-hidden pb-16 pr-5 md:block transition-all duration-300"
        :style="{ width: isSidebarCollapsed ? '80px' : undefined }"
      >
        <!-- Toggle button - positioned at top right, moved left to avoid menu curve -->
        <button
          @click="toggleSidebar"
          class="hidden xl:flex absolute top-4 right-2 z-50 items-center justify-center w-7 h-7 rounded-lg bg-white/20 backdrop-blur-sm text-white/70 hover:bg-white/30 hover:text-white transition-colors"
        >
          <Lucide :icon="isSidebarCollapsed ? 'ChevronRight' : 'ChevronLeft'" class="w-3 h-3" />
        </button>
        
        <RouterLink
          :to="{ name: 'dashboard' }"
          class="flex items-center pt-4 pl-2 overflow-hidden"
        >
          <!-- Full logo with text - show when expanded -->
          <img 
            v-if="!isSidebarCollapsed"
            src="@/assets/images/logo.svg" 
            alt="CetakNow" 
            class="hidden xl:block h-8 w-auto"
          />
          <!-- Collapsed logo - show when collapsed or on mobile -->
          <img 
            v-else
            src="@/assets/images/logo-collapsed.svg" 
            alt="CetakNow" 
            class="hidden xl:block h-8 w-auto"
          />
          <!-- Mobile logo -->
          <img 
            src="@/assets/images/logo-collapsed.svg" 
            alt="CetakNow" 
            class="xl:hidden h-8 w-auto"
          />
        </RouterLink>
        <div class="my-6 side-nav__divider"></div>
        <ul>
          <template v-for="(menu, menuKey) in formattedMenu">
            <li
              v-if="menu == 'divider'"
              type="li"
              class="my-6 side-nav__divider"
              :key="'divider-' + menuKey"
            ></li>
            <li v-else :key="menuKey">
              <a
                :href="
                  menu.subMenu
                    ? '#'
                    : ((pageName: string | undefined) => {
                        try {
                          return router.resolve({
                            name: pageName,
                          }).fullPath;
                        } catch (err) {
                          return '';
                        }
                      })(menu.pageName)
                "
                @click="(event: MouseEvent) => {
                  event.preventDefault();
                  linkTo(menu, router, formattedMenu);
                  setFormattedMenu([...formattedMenu]);
                }"
                :class="[
                  menu.active ? 'side-menu side-menu--active' : 'side-menu',
                ]"
              >
                <div class="side-menu__icon">
                  <Lucide :icon="menu.icon" />
                </div>
                <div class="side-menu__title" :class="{ 'xl:!hidden': isSidebarCollapsed }">
                  {{ menu.title }}
                  <div
                    v-if="menu.subMenu"
                    :class="[
                      'side-menu__sub-icon',
                      { 'transform rotate-180': menu.activeDropdown },
                    ]"
                  >
                    <Lucide icon="ChevronDown" />
                  </div>
                </div>
              </a>
              <Transition @enter="enter" @leave="leave">
                <ul
                  v-if="menu.subMenu && menu.activeDropdown"
                  :class="{ 'side-menu__sub-open': menu.activeDropdown }"
                >
                  <li
                    v-for="(subMenu, subMenuKey) in menu.subMenu"
                    :key="subMenuKey"
                  >
                    <a
                      :href="
                        subMenu.subMenu
                          ? '#'
                          : ((pageName: string | undefined) => {
                              try {
                                return router.resolve({
                                  name: pageName,
                                }).fullPath;
                              } catch (err) {
                                return '';
                              }
                            })(subMenu.pageName)
                      "
                      :class="[
                        subMenu.active
                          ? 'side-menu side-menu--active'
                          : 'side-menu',
                      ]"
                      @click="(event: MouseEvent) => {
                        event.preventDefault();
                        linkTo(subMenu, router);
                        setFormattedMenu([...formattedMenu]);
                      }"
                    >
                      <div class="side-menu__icon">
                        <Lucide :icon="subMenu.icon" />
                      </div>
                      <div class="side-menu__title" :class="{ 'xl:!hidden': isSidebarCollapsed }">
                        {{ subMenu.title }}
                      </div>
                    </a>
                  </li>
                </ul>
              </Transition>
            </li>
          </template>
        </ul>
      </nav>
      <!-- END: Side Menu -->
      <!-- BEGIN: Content -->
      <div
        class="md:max-w-auto min-h-screen min-w-0 max-w-full flex-1 rounded-[30px] bg-slate-100 px-4 pb-10 before:block before:h-px before:w-full before:content-[''] dark:bg-darkmode-700 md:px-[22px]"
      >
        <TopBar />
        <RouterView />
      </div>
      <!-- END: Content -->
    </div>
  </div>
  
  <!-- Impersonation Banner -->
  <ImpersonationBanner />
</template>

import type { SidebarSection } from "../types";
import { ROUTES } from "@shared/constants/routes";

export const useAppSidebar = defineStore('sidebar', () => {
  const isSidebarCollapsed = ref(true)
  const isMobileMenuOpen = ref(false)

  const sections = ref<SidebarSection[]>([
    {
      name: 'Dashboard',
      pageName: 'Dashboard',
      icon: 'lucide:layout-dashboard',
      link: ROUTES.HOME,
    },
    {
      name: 'Calendar',
      pageName: 'calendar',
      icon: 'lucide:calendar',
      link: ROUTES.CALENDAR,
    },
    {
      name: 'Notes',
      pageName: 'notes',
      icon: 'clarity:note-line',
      link: ROUTES.NOTES,
    },
    {
      name: 'Notifications',
      pageName: 'notifications',
      icon: 'lucide:bell',
      link: ROUTES.NOTIFICATIONS,
    },
    {
      name: 'Settings',
      pageName: 'settings',
      icon: 'lucide:settings',
      link: ROUTES.SETTINGS,
    },
  ])

  const toggleSection = ({ name, value }: { name: string; value: boolean }) => {
    sections.value.forEach((s) => {
      if (s.name === name) {
        s.open = value
      }
    })
  }

  const handleSidebarToggle = () => {
    isSidebarCollapsed.value = !isSidebarCollapsed.value
  }

  const openMobileMenu = () => {
    isMobileMenuOpen.value = true
  }

  const closeMobileMenu = () => {
    isMobileMenuOpen.value = false
  }

  return {
    isSidebarCollapsed,
    isMobileMenuOpen,
    sections,
    toggleSection,
    handleSidebarToggle,
    openMobileMenu,
    closeMobileMenu,
  }
})

import { create } from 'zustand'
export const useUI = create<{ menu: boolean; demo: boolean; search: boolean }>(() => ({
  menu: false,
  demo: !sessionStorage.getItem('specxy.hideDemo'),
  search: false,
}))

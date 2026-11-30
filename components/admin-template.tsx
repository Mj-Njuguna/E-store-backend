"use client";

import { createContext, useContext } from "react";

import { TEMPLATES, capitalize, type ShopTemplate } from "@/lib/templates";

const AdminTemplateContext = createContext<ShopTemplate>(TEMPLATES.sneakers);

/** Set once by the dashboard layout: the template of the store being edited. */
export const AdminTemplateProvider = ({ template, children }: { template: ShopTemplate; children: React.ReactNode }) => (
  <AdminTemplateContext.Provider value={template}>{children}</AdminTemplateContext.Provider>
);

/**
 * The store's template and its words, ready for UI copy:
 * item "pair", items "pairs", Items "Pairs", group "brand", Groups "Brands"…
 */
export const useAdminTemplate = () => {
  const t = useContext(AdminTemplateContext);
  const { item, items, group, groups } = t.words;
  return {
    template: t,
    w: { item, items, group, groups, Item: capitalize(item), Items: capitalize(items), Group: capitalize(group), Groups: capitalize(groups) },
  };
};

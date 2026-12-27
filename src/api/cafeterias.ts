import { request } from "./http";

export interface Cafeteria {
  cafeteriaId: number;
  name: string;
  phone: string;
  createdAt: string;
  deletedAt: string | null;
  pausedAt?: string | null;
}

export interface CafeteriaEmployee {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  roleName: string;
}

export interface CafeteriaDetail {
  cafeteriaId: number;
  name: string;
  phone: string;
  createdAt: string;
  pausedAt?: string | null;
  employees: CafeteriaEmployee[];
}

export interface CafeteriaRequest {
  name: string;
  phone: string;
}

export interface MenuIngredient {
  ingredientId?: number;
  id?: number;
  name: string;
  isRemovable?: boolean;
  removable?: boolean;
}

export interface CafeteriaMenuItem {
  itemId?: number;
  id?: number;
  name: string;
  price: number;
  quantity?: number;
  available: boolean;
  isAvailable?: boolean;
  ingredients?: MenuIngredient[];
  imageUrl?: string | null;
  description?: string | null;
}

export interface CustomerMenuResponse {
  cafeteriaId?: number;
  cafeteriaName?: string;
  items?: CafeteriaMenuItem[];
}

function normalizeIngredient(ing: MenuIngredient): MenuIngredient {
  const removableFlag = ing.isRemovable ?? ing.removable ?? false;
  return {
    ...ing,
    ingredientId: ing.ingredientId ?? ing.id,
    isRemovable: removableFlag,
    removable: removableFlag,
  };
}

function normalizeMenuItem(item: CafeteriaMenuItem): CafeteriaMenuItem {
  const resolvedAvailable = item.available ?? item.isAvailable ?? true;
  return {
    ...item,
    itemId: item.itemId ?? item.id,
    available: resolvedAvailable,
    isAvailable: resolvedAvailable,
    ingredients: Array.isArray(item.ingredients)
        ? item.ingredients.map(normalizeIngredient)
        : undefined,
  };
}

export const cafeteriasApi = {
  list: (signal?: AbortSignal) =>
      request<Cafeteria[]>("/api/admin/cafeterias", { signal }),

  get: (id: number, signal?: AbortSignal) =>
      request<CafeteriaDetail>(`/api/admin/cafeterias/${id}`, { signal }),

  customerList: (signal?: AbortSignal) =>
      request<Cafeteria[]>("/api/customer/cafeterias", { signal }),

  customerMenu: async (
      cafeteriaId: number,
      signal?: AbortSignal,
  ): Promise<CafeteriaMenuItem[]> => {
    const res = await request<CustomerMenuResponse | CafeteriaMenuItem[]>(
        `/api/customer/cafeterias/${cafeteriaId}/menu`,
        { signal },
    );
    const rawItems = Array.isArray(res)
        ? res
        : Array.isArray(res?.items)
            ? res.items
            : [];
    return rawItems.map(normalizeMenuItem);
  },

  myCafeteria: (signal?: AbortSignal) =>
      request<CafeteriaDetail>("/api/employee/cafeteria", { signal }),

  create: (body: CafeteriaRequest) =>
      request<Cafeteria>("/api/admin/cafeterias", { method: "POST", body }),

  update: (id: number, body: CafeteriaRequest) =>
      request<Cafeteria>(`/api/admin/cafeterias/${id}`, { method: "PUT", body }),

  pause: (id: number) =>
      request<Cafeteria>(`/api/admin/cafeterias/${id}/pause`, { method: "POST" }),

  resume: (id: number) =>
      request<Cafeteria>(`/api/admin/cafeterias/${id}/resume`, { method: "POST" }),

  remove: (id: number) =>
      request<void>(`/api/admin/cafeterias/${id}`, { method: "DELETE" }),
};
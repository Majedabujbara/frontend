import { request } from "./http";

export interface Cafeteria {
  cafeteriaId: number;
  name: string;
  phone: string;
  createdAt: string;
  deletedAt: string | null;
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
  employees: CafeteriaEmployee[];
}

export interface CafeteriaRequest {
  name: string;
  phone: string;
}

export interface CafeteriaMenuItem {
  itemId?: number;
  id?: number;
  name: string;
  price: number;
  quantity?: number;
  available?: boolean;
  imageUrl?: string | null;
  description?: string | null;
}

export interface CustomerMenuResponse {
  cafeteriaId?: number;
  cafeteriaName?: string;
  items?: CafeteriaMenuItem[];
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
    if (Array.isArray(res)) return res;
    return Array.isArray(res?.items) ? res.items : [];
  },

  myCafeteria: (signal?: AbortSignal) =>
      request<CafeteriaDetail>("/api/employee/cafeteria", { signal }),

  create: (body: CafeteriaRequest) =>
      request<Cafeteria>("/api/admin/cafeterias", { method: "POST", body }),

  update: (id: number, body: CafeteriaRequest) =>
      request<Cafeteria>(`/api/admin/cafeterias/${id}`, { method: "PUT", body }),

  remove: (id: number) =>
      request<void>(`/api/admin/cafeterias/${id}`, { method: "DELETE" }),
};
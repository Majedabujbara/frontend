import { getUserRole } from "../auth/auth.ts";
import AdminProfile from "./profile/AdminProfile.tsx";
import CustomerProfile from "./profile/CustomerProfile.tsx";
import EmployeeProfile from "./profile/EmployeeProfile.tsx";

export default function Profile() {
    const role = getUserRole();

    if (role === "ADMIN") {
        return <AdminProfile />;
    }

    if (role === "EMPLOYEE") {
        return <EmployeeProfile />;
    }

    return <CustomerProfile />;
}
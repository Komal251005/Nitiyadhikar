const BASE_URL = import.meta.env?.VITE_API_BASE_URL || "http://localhost:5000/api";
const API_URL = `${BASE_URL}/auth`;

export const getProfile = async () => {
    const token = localStorage.getItem("token");

    const response = await fetch(`${API_URL}/profile`, {
        method: "GET",
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || "Failed to get profile");
    }

    return data;
};
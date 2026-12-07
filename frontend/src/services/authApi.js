const BASE_URL = import.meta.env?.VITE_API_BASE_URL || "http://localhost:5000/api";
const API_URL = `${BASE_URL}/auth`;

export const signupUser = async (userDataOrUsername, password) => {
    let payload;
    if (typeof userDataOrUsername === "object" && userDataOrUsername !== null) {
        payload = userDataOrUsername;
    } else {
        payload = { username: userDataOrUsername, password };
    }

    const response = await fetch(`${API_URL}/signup`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || "Signup failed");
    }

    return data;
};

export const loginUser = async (username, password) => {
    const response = await fetch(`${API_URL}/login`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ username, password })
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || "Login failed");
    }

    return data;
};

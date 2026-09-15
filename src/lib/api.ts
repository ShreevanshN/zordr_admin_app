import axios from 'axios';

// Default to localhost if not specified
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

const api = axios.create({
    baseURL: API_URL,
});

// Add a request interceptor to attach the token
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('partnerAuthToken');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// Add a response interceptor to handle errors
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response && error.response.status === 401) {
            // Token expired or invalid
            localStorage.removeItem('partnerAuthToken');
            localStorage.removeItem('partnerUser');
            window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);

export const apiFetch = async (endpoint: string, options: any = {}) => {
    try {
        const { method = 'GET', data, params, headers } = options;
        const response = await api({
            url: endpoint,
            method,
            data,
            params,
            headers,
        });
        return response.data;
    } catch (error: any) {
        // Extract the most useful message from the backend response
        const serverMessage =
            error.response?.data?.message ||   // { message: "..." }
            error.response?.data?.error ||      // { error: "..." }
            (typeof error.response?.data === 'string' ? error.response.data : null) ||
            error.message ||
            'An unexpected error occurred';

        // Throw a real Error so .message is always available in onError handlers
        const err = new Error(serverMessage);
        (err as any).status = error.response?.status;
        (err as any).data = error.response?.data;
        throw err;
    }
};

export default api;


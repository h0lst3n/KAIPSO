const apiService = () => {
    const get = async <T>(url: string, params?: RequestInit): Promise<T> => {
        const response = await fetch(url, {
            ...params,
            method: 'GET',
        });

        if (!response.ok) {
            throw new Error(`Response status: ${response.status}`);
        } else {
            return await response.json();
        }
    };

    return { get };
};

export default apiService;

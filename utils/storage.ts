import AsyncStorage from '@react-native-async-storage/async-storage';

const CACHE_PREFIX = '@walkzy_cache_';

export const saveCache = async (key: string, data: any) => {
    try {
        const jsonValue = JSON.stringify({
            data,
            timestamp: Date.now(),
        });
        await AsyncStorage.setItem(CACHE_PREFIX + key, jsonValue);
    } catch (e) {
        console.error('Error saving cache:', e);
    }
};

export const getCache = async (key: string, expirationMs?: number) => {
    try {
        const jsonValue = await AsyncStorage.getItem(CACHE_PREFIX + key);
        if (!jsonValue) return null;

        const { data, timestamp } = JSON.parse(jsonValue);

        if (expirationMs && Date.now() - timestamp > expirationMs) {
            return null; // Cache expired
        }

        return data;
    } catch (e) {
        console.error('Error getting cache:', e);
        return null;
    }
};

export const removeCache = async (key: string) => {
    try {
        await AsyncStorage.removeItem(CACHE_PREFIX + key);
    } catch (e) {
        console.error('Error removing cache:', e);
    }
};

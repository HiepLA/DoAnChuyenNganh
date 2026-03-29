export interface Province {
    code: number;
    name: string;
    division_type: string;
    codename: string;
    phone_code: number;
}

export interface District {
    code: number;
    name: string;
    division_type: string;
    codename: string;
    province_code: number;
}

export interface Ward {
    code: number;
    name: string;
    division_type: string;
    codename: string;
    district_code: number;
}

const BASE_URL = 'https://provinces.open-api.vn/api';
const PROXY_URL = 'https://api.allorigins.win/raw?url=';

let provinceCache: Province[] | null = null;
const districtCache: Record<number, District[]> = {};
const wardCache: Record<number, Ward[]> = {};

const fetchWithFallback = async (url: string) => {
    try {
        const response = await fetch(url, { headers: { Accept: 'application/json' } });
        if (!response.ok) {
            throw new Error(`Status ${response.status}`);
        }
        return await response.json();
    } catch (error) {
        console.error(`Error fetching ${url}:`, error);
        try {
            const proxyUrl = `${PROXY_URL}${encodeURIComponent(url)}`;
            const proxyResponse = await fetch(proxyUrl, { headers: { Accept: 'application/json' } });
            if (!proxyResponse.ok) {
                throw new Error(`Fallback status ${proxyResponse.status}`);
            }
            return await proxyResponse.json();
        } catch (proxyError) {
            console.error('AddressService fallback failed:', proxyError);
            return null;
        }
    }
};

export const AddressService = {
    getProvinces: async (forceRefresh = false): Promise<Province[]> => {
        if (!forceRefresh && provinceCache?.length) {
            return provinceCache;
        }

        const data = await fetchWithFallback(`${BASE_URL}/p/`);
        const list = Array.isArray(data) ? data : [];
        if (list.length) {
            provinceCache = list;
        }
        return list;
    },

    getDistricts: async (provinceCode: number, forceRefresh = false): Promise<District[]> => {
        if (!forceRefresh && districtCache[provinceCode]?.length) {
            return districtCache[provinceCode];
        }

        const data = await fetchWithFallback(`${BASE_URL}/p/${provinceCode}?depth=2`);
        const districts = Array.isArray(data?.districts) ? data.districts : [];
        if (districts.length) {
            districtCache[provinceCode] = districts;
        }
        return districts;
    },

    getWards: async (districtCode: number, forceRefresh = false): Promise<Ward[]> => {
        if (!forceRefresh && wardCache[districtCode]?.length) {
            return wardCache[districtCode];
        }

        const data = await fetchWithFallback(`${BASE_URL}/d/${districtCode}?depth=2`);
        const wards = Array.isArray(data?.wards) ? data.wards : [];
        if (wards.length) {
            wardCache[districtCode] = wards;
        }
        return wards;
    },
};

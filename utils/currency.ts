export const formatCurrency = (amount: number | string | null | undefined): string => {
    const value = Number(amount);
    if (isNaN(value)) return '0đ';
    return value.toLocaleString('vi-VN') + 'đ';
};

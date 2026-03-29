import React, { useState, useEffect } from 'react';
import {
    View,
    StyleSheet,
    Modal,
    TouchableOpacity,
    ScrollView,
    TextInput,
    Alert,
    ActivityIndicator,
    Platform,
    Text,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { ThemedText } from './themed-text';
import * as ReviewService from '@/services/ReviewService';

interface ReviewModalProps {
    visible: boolean;
    onClose: () => void;
    orderItem: any;
    orderId: string;
    onSuccess: () => void;
}

const MODERN_BLUE = '#0066FF';

export const ReviewModal = ({ visible, onClose, orderItem, orderId, onSuccess }: ReviewModalProps) => {
    const [rating, setRating] = useState(5);
    const [content, setContent] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [selectedTags, setSelectedTags] = useState<string[]>([]);

    const reviewTags = ['Đúng mô tả', 'Đóng gói đẹp', 'Giao hàng nhanh', 'Chất lượng tốt'];

    useEffect(() => {
        if (visible) {
            setRating(5);
            setContent('');
            setSelectedTags([]);
        }
    }, [visible]);

    const handleTagToggle = (tag: string) => {
        if (selectedTags.includes(tag)) {
            setSelectedTags(selectedTags.filter((t) => t !== tag));
        } else {
            setSelectedTags([...selectedTags, tag]);
        }
    };

    const handleSubmit = async () => {
        if (rating < 1) {
            Alert.alert('Thông báo', 'Vui lòng chọn số sao đánh giá.');
            return;
        }

        setIsSubmitting(true);
        try {
            const reviewData = {
                product: orderItem.productId || orderItem.product,
                order: orderId,
                rating: rating,
                content: content,
                tags: selectedTags,
                variation: orderItem.variation || {},
            };

            const response = await ReviewService.createReview(reviewData);
            if (response.status === 'OK') {
                Alert.alert('Thành công', 'Cảm ơn bạn đã đánh giá sản phẩm!');
                onSuccess();
                onClose();
            } else {
                Alert.alert('Lỗi', response.message || 'Không thể gửi đánh giá.');
            }
        } catch (error: any) {
            console.error('Submit review error:', error);
            Alert.alert('Lỗi', error.message || 'Đã có lỗi xảy ra.');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Modal
            visible={visible}
            animationType="slide"
            transparent={true}
            onRequestClose={onClose}
        >
            <View style={styles.modalOverlay}>
                <View style={styles.modalContent}>
                    <View style={styles.modalHeader}>
                        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                            <Ionicons name="close" size={24} color="#333" />
                        </TouchableOpacity>
                        <ThemedText style={styles.modalTitle}>Đánh giá sản phẩm</ThemedText>
                        <TouchableOpacity
                            onPress={handleSubmit}
                            disabled={isSubmitting}
                            style={[styles.headerSubmit, { opacity: isSubmitting ? 0.5 : 1 }]}
                        >
                            <ThemedText style={styles.headerSubmitText}>Gửi</ThemedText>
                        </TouchableOpacity>
                    </View>

                    <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
                        {/* Product Summary */}
                        <View style={styles.productSummary}>
                            <Image source={{ uri: orderItem?.image }} style={styles.productImage} />
                            <View style={styles.productInfo}>
                                <ThemedText style={styles.productName} numberOfLines={2}>
                                    {orderItem?.name || orderItem?.productName}
                                </ThemedText>
                                {!!(orderItem?.variation?.color || orderItem?.variation?.size) && (
                                    <View style={styles.variationBadge}>
                                        <ThemedText style={styles.variationText}>
                                            Phân loại: {[orderItem.variation.color, orderItem.variation.size].filter(Boolean).join(', ')}
                                        </ThemedText>
                                    </View>
                                )}
                            </View>
                        </View>

                        {/* Star Rating Section - Premium Select Style */}
                        <View style={styles.ratingSection}>
                            <ThemedText style={styles.sectionLabelCenter}>Vui lòng đánh giá chất lượng sản phẩm</ThemedText>
                            <View style={styles.starsContainer}>
                                {[1, 2, 3, 4, 5].map((star) => {
                                    const isActive = star <= rating;
                                    return (
                                        <TouchableOpacity
                                            key={star}
                                            onPress={() => setRating(star)}
                                            style={[
                                                styles.starButton,
                                                isActive && styles.starButtonActive
                                            ]}
                                            activeOpacity={0.7}
                                        >
                                            <Ionicons
                                                name={isActive ? 'star' : 'star-outline'}
                                                size={24}
                                                color={isActive ? '#FFD211' : '#CBD5E1'}
                                            />
                                            <ThemedText style={[styles.starButtonText, isActive && styles.starButtonTextActive]}>
                                                {star}
                                            </ThemedText>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                            <View style={styles.ratingEmotionBox}>
                                <ThemedText style={styles.ratingLabel}>
                                    {rating === 5 && '🤩 Tuyệt vời'}
                                    {rating === 4 && '😊 Hài lòng'}
                                    {rating === 3 && '😐 Bình thường'}
                                    {rating === 2 && '🙁 Không hài lòng'}
                                    {rating === 1 && '😡 Rất tệ'}
                                </ThemedText>
                            </View>
                        </View>

                        {/* Comment Section with Tags Inside */}
                        <View style={styles.contentCard}>
                            <TextInput
                                style={styles.commentInput}
                                placeholder="Hãy chia sẻ những điều bạn thích về sản phẩm này với những người mua khác nhé."
                                multiline
                                numberOfLines={6}
                                value={content}
                                onChangeText={setContent}
                                textAlignVertical="top"
                                placeholderTextColor="#94A3B8"
                            />

                            <View style={styles.tagsContainer}>
                                {reviewTags.map((tag) => {
                                    const isActive = selectedTags.includes(tag);
                                    return (
                                        <TouchableOpacity
                                            key={tag}
                                            onPress={() => handleTagToggle(tag)}
                                            style={[
                                                styles.tagChip,
                                                isActive && styles.tagChipActive
                                            ]}
                                        >
                                            <ThemedText
                                                style={[
                                                    styles.tagText,
                                                    isActive && styles.tagTextActive
                                                ]}
                                            >
                                                {tag}
                                            </ThemedText>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        </View>

                        <View style={styles.mediaSection}>
                            <TouchableOpacity style={styles.mediaButton}>
                                <Ionicons name="camera-outline" size={24} color={MODERN_BLUE} />
                                <ThemedText style={styles.mediaButtonText}>Hình ảnh</ThemedText>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.mediaButton}>
                                <Ionicons name="videocam-outline" size={24} color={MODERN_BLUE} />
                                <ThemedText style={styles.mediaButtonText}>Video</ThemedText>
                            </TouchableOpacity>
                        </View>

                        <View style={styles.anonymousRow}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                    <Ionicons name="eye-outline" size={20} color="#64748B" />
                                    <ThemedText style={styles.anonymousText}>Hiển thị tên đăng nhập</ThemedText>
                                </View>
                                <Ionicons name="toggle" size={32} color={MODERN_BLUE} />
                            </View>
                            <ThemedText style={styles.anonymousSubtext}>Tên tài khoản của bạn sẽ hiển thị như n*****1</ThemedText>
                        </View>
                    </ScrollView>

                    {isSubmitting && (
                        <View style={styles.loadingOverlay}>
                            <ActivityIndicator size="large" color={MODERN_BLUE} />
                        </View>
                    )}
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    modalOverlay: {
        flex: 1,
        backgroundColor: '#fff',
    },
    modalContent: {
        flex: 1,
        backgroundColor: '#F8FAFC',
    },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingTop: Platform.OS === 'ios' ? 50 : 20,
        paddingBottom: 16,
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: '#F1F5F9',
    },
    modalTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#1E293B',
    },
    closeButton: {
        padding: 4,
    },
    headerSubmit: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        backgroundColor: MODERN_BLUE,
        borderRadius: 20,
    },
    headerSubmitText: {
        color: '#fff',
        fontSize: 14,
        fontWeight: '700',
    },
    modalBody: {
        flex: 1,
    },
    productSummary: {
        flexDirection: 'row',
        padding: 16,
        backgroundColor: '#fff',
        gap: 12,
        marginBottom: 8,
    },
    productImage: {
        width: 60,
        height: 60,
        borderRadius: 8,
        backgroundColor: '#F8FAFC',
    },
    productInfo: {
        flex: 1,
        justifyContent: 'center',
    },
    productName: {
        fontSize: 15,
        fontWeight: '500',
        color: '#1E293B',
        marginBottom: 6,
    },
    variationBadge: {
        backgroundColor: '#F1F5F9',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 4,
        alignSelf: 'flex-start',
    },
    variationText: {
        fontSize: 11,
        color: '#64748B',
    },
    ratingSection: {
        alignItems: 'center',
        paddingVertical: 24,
        backgroundColor: '#fff',
        marginBottom: 8,
    },
    sectionLabelCenter: {
        fontSize: 14,
        color: '#64748B',
        marginBottom: 20,
        fontWeight: '500',
    },
    starsContainer: {
        flexDirection: 'row',
        gap: 10,
        marginBottom: 16,
    },
    starButton: {
        width: 54,
        height: 54,
        borderRadius: 12,
        backgroundColor: '#fff',
        borderWidth: 1.5,
        borderColor: '#E2E8F0',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2,
    },
    starButtonActive: {
        borderColor: MODERN_BLUE,
        backgroundColor: 'rgba(0, 102, 255, 0.05)',
    },
    starButtonText: {
        fontSize: 12,
        fontWeight: '700',
        color: '#94A3B8',
    },
    starButtonTextActive: {
        color: MODERN_BLUE,
    },
    ratingEmotionBox: {
        backgroundColor: '#F8FAFC',
        paddingHorizontal: 16,
        paddingVertical: 6,
        borderRadius: 20,
    },
    ratingLabel: {
        fontSize: 14,
        color: MODERN_BLUE,
        fontWeight: '700',
    },
    contentCard: {
        backgroundColor: '#fff',
        padding: 16,
        marginBottom: 8,
    },
    commentInput: {
        fontSize: 15,
        color: '#1E293B',
        minHeight: 120,
        textAlignVertical: 'top',
        marginBottom: 16,
        lineHeight: 22,
    },
    tagsContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    tagChip: {
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        backgroundColor: '#F8FAFC',
    },
    tagChipActive: {
        borderColor: MODERN_BLUE,
        backgroundColor: 'rgba(0, 102, 255, 0.05)',
    },
    tagText: {
        fontSize: 13,
        color: '#64748B',
        fontWeight: '500',
    },
    tagTextActive: {
        color: MODERN_BLUE,
        fontWeight: '600',
    },
    mediaSection: {
        flexDirection: 'row',
        backgroundColor: '#fff',
        padding: 16,
        gap: 12,
        marginBottom: 8,
    },
    mediaButton: {
        flex: 1,
        height: 80,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        backgroundColor: '#fff',
    },
    mediaButtonText: {
        fontSize: 12,
        color: '#64748B',
        fontWeight: '600',
    },
    anonymousRow: {
        backgroundColor: '#fff',
        padding: 16,
        marginBottom: 40,
    },
    anonymousText: {
        fontSize: 15,
        color: '#1E293B',
        fontWeight: '500',
        marginLeft: 8,
    },
    anonymousSubtext: {
        fontSize: 12,
        color: '#94A3B8',
        marginTop: 6,
    },
    loadingOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(255,255,255,0.7)',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 100,
    },
});

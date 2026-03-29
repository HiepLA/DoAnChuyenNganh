import React, { useState, useRef, useEffect } from 'react';
import {
    View,
    StyleSheet,
    TouchableOpacity,
    Modal,
    FlatList,
    TextInput,
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    SafeAreaView,
    Text,
    Image
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { sendChatMessage, ChatMessage } from '@/services/ChatService';
import { useAuth } from '@/contexts/AuthContext';
import { Colors } from '@/constants/theme';
import { useRouter } from 'expo-router';
import { tokenStorage } from '@/services/api';

const PRIMARY_COLOR = '#0066FF';

interface QuickSuggestion {
    label: string;
    payload: string;
    autoSend: boolean;
}

const QUICK_SUGGESTIONS: QuickSuggestion[] = [
    { label: 'Sản phẩm bán chạy', payload: 'Sản phẩm bán chạy', autoSend: true },
    { label: 'Sản phẩm mới', payload: 'Sản phẩm mới về', autoSend: true },
    { label: 'Tra cứu đơn hàng', payload: 'Tra cứu đơn hàng', autoSend: false },
    { label: 'Mã giảm giá', payload: 'Khuyến mãi hiện có', autoSend: true },
];

export default function ChatWidget() {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([
        {
            role: 'assistant',
            content: 'Xin chào! Mình là trợ lý AI của Walkzy. Mình có thể giúp gì cho bạn hôm nay?',
            timestamp: new Date(),
        }
    ]);
    const [inputText, setInputText] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const flatListRef = useRef<FlatList>(null);

    const { user } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (isOpen) {
            setTimeout(() => flatListRef.current?.scrollToEnd(), 100);
        }
    }, [messages, isOpen]);

    const handleSend = async (text: string = inputText) => {
        const trimmedText = text.trim();
        if (!trimmedText) return;

        // Add user message
        const userMsg: ChatMessage = {
            role: 'user',
            content: trimmedText,
            timestamp: new Date(),
        };

        setMessages(prev => [...prev, userMsg]);
        setInputText('');
        setIsLoading(true);

        try {
            // Prepare conversation history for API
            const history = messages.map(m => ({
                role: m.role,
                content: m.content
            }));

            // In real scenario, we might attach tracking info from tracking 'userMsg' if tracking order
            // For now, simpler implementation
            const token = await tokenStorage.getAccessToken();
            const response = await sendChatMessage(
                trimmedText,
                history,
                token || null
            );

            if (response && (response.text || response.message)) {
                const botMsg: ChatMessage = {
                    role: 'assistant',
                    content: response.text || response.message,
                    timestamp: new Date(),
                    products: response.products,
                    orders: response.orders,
                    promotions: response.promotions
                };
                setMessages(prev => [...prev, botMsg]);
            } else {
                const errorMsg: ChatMessage = {
                    role: 'assistant',
                    content: 'Xin lỗi, mình không hiểu ý bạn. Bạn thử lại nhé.',
                    timestamp: new Date(),
                    isError: true
                };
                setMessages(prev => [...prev, errorMsg]);
            }

        } catch (error: any) {
            const errorMsg: ChatMessage = {
                role: 'assistant',
                content: error.message || 'Có lỗi xảy ra, vui lòng thử lại sau.',
                timestamp: new Date(),
                isError: true
            };
            setMessages(prev => [...prev, errorMsg]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleSuggestionPress = (suggestion: QuickSuggestion) => {
        if (suggestion.autoSend) {
            handleSend(suggestion.payload);
        } else {
            setInputText(suggestion.payload);
        }
    };

    const handleProductPress = (product: any) => {
        setIsOpen(false);
        router.push({
            pathname: '/product/[id]',
            params: { id: product._id || product.id }
        });
    };

    const renderProductItem = (item: any) => (
        <TouchableOpacity
            key={item._id || item.id}
            style={styles.productCard}
            onPress={() => handleProductPress(item)}
        >
            <Image
                source={{ uri: item.image }}
                style={styles.productImage}
            />
            <View style={styles.productInfo}>
                <Text numberOfLines={2} style={styles.productName}>{item.name}</Text>
                <Text style={styles.productPrice}>{item.price?.toLocaleString('vi-VN')}đ</Text>
            </View>
        </TouchableOpacity>
    );

    const renderMessage = ({ item }: { item: ChatMessage }) => {
        const isUser = item.role === 'user';
        return (
            <View style={[
                styles.messageContainer,
                isUser ? styles.userMessage : styles.botMessage,
                item.isError && styles.errorMessage
            ]}>
                {!isUser && (
                    <View style={styles.botAvatar}>
                        <Ionicons name="logo-android" size={16} color="#fff" />
                    </View>
                )}
                <View style={[
                    styles.bubble,
                    isUser ? styles.userBubble : styles.botBubble
                ]}>
                    <Text style={[styles.messageText, isUser ? styles.userText : styles.botText]}>
                        {item.content}
                    </Text>

                    {/* Render Products if any */}
                    {item.products && item.products.length > 0 && (
                        <View style={styles.productsContainer}>
                            <Text style={styles.subHeader}>Sản phẩm gợi ý:</Text>
                            <View style={styles.productsGrid}>
                                {item.products.map(renderProductItem)}
                            </View>
                        </View>
                    )}
                </View>
            </View>
        );
    };

    return (
        <>
            <TouchableOpacity
                style={styles.fab}
                onPress={() => setIsOpen(true)}
                activeOpacity={0.8}
            >
                <Ionicons name="chatbubbles" size={26} color="#fff" />
                <View style={styles.badge} />
            </TouchableOpacity>

            <Modal
                visible={isOpen}
                animationType="slide"
                presentationStyle="pageSheet"
                onRequestClose={() => setIsOpen(false)}
            >
                <SafeAreaView style={styles.container}>
                    {/* Header */}
                    <View style={styles.header}>
                        <View style={styles.headerTitleContainer}>
                            <Ionicons name="chatbubbles" size={22} color={PRIMARY_COLOR} />
                            <View>
                                <Text style={styles.headerTitle}>Walkzy AI Chat</Text>
                                <Text style={styles.headerSubtitle}>Luôn sẵn sàng hỗ trợ bạn</Text>
                            </View>
                        </View>
                        <TouchableOpacity onPress={() => setIsOpen(false)} style={styles.closeButton}>
                            <Ionicons name="close" size={24} color="#64748B" />
                        </TouchableOpacity>
                    </View>

                    {/* Messages */}
                    <FlatList
                        ref={flatListRef}
                        data={messages}
                        renderItem={renderMessage}
                        keyExtractor={(_, index) => index.toString()}
                        contentContainerStyle={styles.listContent}
                        style={styles.list}
                        ListFooterComponent={isLoading ? (
                            <View style={styles.loadingContainer}>
                                <ActivityIndicator size="small" color={PRIMARY_COLOR} />
                                <Text style={styles.loadingText}>Walkzy đang soạn tin...</Text>
                            </View>
                        ) : null}
                    />

                    {/* Suggestions */}
                    <View style={styles.suggestionsContainer}>
                        <FlatList
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            data={QUICK_SUGGESTIONS}
                            keyExtractor={item => item.label}
                            renderItem={({ item }) => (
                                <TouchableOpacity
                                    style={styles.suggestionChip}
                                    onPress={() => handleSuggestionPress(item)}
                                >
                                    <Text style={styles.suggestionText}>{item.label}</Text>
                                </TouchableOpacity>
                            )}
                            contentContainerStyle={{ paddingHorizontal: 16 }}
                        />
                    </View>

                    {/* Input */}
                    <KeyboardAvoidingView
                        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
                        style={styles.inputWrapper}
                    >
                        <View style={styles.inputContainer}>
                            <TextInput
                                style={styles.input}
                                placeholder="Nhập tin nhắn..."
                                placeholderTextColor="#94A3B8"
                                value={inputText}
                                onChangeText={setInputText}
                                onSubmitEditing={() => handleSend()}
                                returnKeyType="send"
                            />
                            <TouchableOpacity
                                style={[styles.sendButton, !inputText.trim() && styles.sendButtonDisabled]}
                                onPress={() => handleSend()}
                                disabled={!inputText.trim() || isLoading}
                            >
                                <Ionicons name="send" size={20} color="#fff" />
                            </TouchableOpacity>
                        </View>
                    </KeyboardAvoidingView>
                </SafeAreaView>
            </Modal>
        </>
    );
}

const styles = StyleSheet.create({
    fab: {
        position: 'absolute',
        bottom: 90, // Above bottom tabs
        right: 20,
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: PRIMARY_COLOR,
        alignItems: 'center',
        justifyContent: 'center',
        elevation: 5,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
        zIndex: 9999,
    },
    badge: {
        position: 'absolute',
        top: 14,
        right: 12,
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: '#10B981', // Online status color
        borderWidth: 1.5,
        borderColor: PRIMARY_COLOR,
    },
    container: {
        flex: 1,
        backgroundColor: '#F8F9FA',
    },
    header: {
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#E2E8F0',
        backgroundColor: '#fff',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    headerTitleContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10
    },
    headerTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: '#1E293B',
    },
    headerSubtitle: {
        fontSize: 12,
        color: '#64748B'
    },
    closeButton: {
        padding: 4
    },
    list: {
        flex: 1,
    },
    listContent: {
        padding: 16,
        gap: 16,
    },
    messageContainer: {
        marginBottom: 8,
        flexDirection: 'row',
        alignItems: 'flex-end',
        maxWidth: '85%',
    },
    userMessage: {
        alignSelf: 'flex-end',
        justifyContent: 'flex-end',
    },
    botMessage: {
        alignSelf: 'flex-start',
        justifyContent: 'flex-start',
    },
    errorMessage: {
    },
    botAvatar: {
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: PRIMARY_COLOR,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 8,
    },
    bubble: {
        padding: 12,
        borderRadius: 16,
    },
    userBubble: {
        backgroundColor: PRIMARY_COLOR,
        borderBottomRightRadius: 4,
    },
    botBubble: {
        backgroundColor: '#fff',
        borderBottomLeftRadius: 4,
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    messageText: {
        fontSize: 15,
        lineHeight: 22,
    },
    userText: {
        color: '#fff',
    },
    botText: {
        color: '#1E293B',
    },
    loadingContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingLeft: 40,
        marginBottom: 10
    },
    loadingText: {
        fontSize: 13,
        color: '#94A3B8',
        fontStyle: 'italic'
    },
    suggestionsContainer: {
        paddingVertical: 12,
        borderTopWidth: 1,
        borderTopColor: '#E2E8F0',
        backgroundColor: '#fff'
    },
    suggestionChip: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: '#CBD5E1',
        marginRight: 8,
        backgroundColor: '#F8FAFC'
    },
    suggestionText: {
        fontSize: 13,
        color: '#475569',
        fontWeight: '500'
    },
    inputWrapper: {
        borderTopWidth: 1,
        borderTopColor: '#E2E8F0',
        backgroundColor: '#fff',
        paddingBottom: Platform.OS === 'ios' ? 0 : 0
    },
    inputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 12,
        gap: 10
    },
    input: {
        flex: 1,
        height: 44,
        backgroundColor: '#F1F5F9',
        borderRadius: 22,
        paddingHorizontal: 16,
        fontSize: 15,
        color: '#1E293B'
    },
    sendButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: PRIMARY_COLOR,
        alignItems: 'center',
        justifyContent: 'center'
    },
    sendButtonDisabled: {
        backgroundColor: '#94A3B8'
    },

    // Products inside chat
    productsContainer: {
        marginTop: 12,
        width: '100%'
    },
    subHeader: {
        fontSize: 13,
        fontWeight: '600',
        color: '#64748B',
        marginBottom: 8
    },
    productsGrid: {
        gap: 8
    },
    productCard: {
        flexDirection: 'row',
        backgroundColor: '#F8FAFC',
        padding: 8,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#E2E8F0'
    },
    productImage: {
        width: 48,
        height: 48,
        borderRadius: 4,
        backgroundColor: '#ddd'
    },
    productInfo: {
        flex: 1,
        marginLeft: 8,
        justifyContent: 'center'
    },
    productName: {
        fontSize: 13,
        fontWeight: '500',
        color: '#1E293B',
        marginBottom: 2
    },
    productPrice: {
        fontSize: 13,
        fontWeight: '700',
        color: PRIMARY_COLOR
    }
});

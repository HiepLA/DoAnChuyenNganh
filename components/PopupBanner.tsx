import React, { useEffect, useState, useMemo } from 'react';
import { View, Modal, TouchableOpacity, StyleSheet, Image, Dimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Animated, {
    FadeIn,
    FadeOut,
    ZoomIn,
    ZoomOut
} from 'react-native-reanimated';
import { getAllBanners, Banner } from '@/services/BannerService';
import { useAuth } from '@/contexts/AuthContext';

const { width, height } = Dimensions.get('window');

const PopupBanner = () => {
    const [modalVisible, setModalVisible] = useState(false);
    const [showContent, setShowContent] = useState(false);
    const [currentPopup, setCurrentPopup] = useState<Banner | null>(null);
    const router = useRouter();
    const { user } = useAuth();

    useEffect(() => {
        fetchPopup();
    }, []);

    const fetchPopup = async () => {
        try {
            const banners = await getAllBanners('popup');
            if (banners && banners.length > 0) {
                const now = new Date();
                const validBanners = banners.filter(banner => {
                    if (!banner.isActive) return false;
                    const b = banner as any;
                    const startDate = b.startDate ? new Date(b.startDate) : null;
                    const endDate = b.endDate ? new Date(b.endDate) : null;

                    if (startDate && now < startDate) return false;
                    if (endDate && now > endDate) return false;

                    return true;
                }).sort((a: any, b: any) => (a.order || 0) - (b.order || 0));

                if (validBanners.length > 0) {
                    const popup = validBanners[0];
                    checkSession(popup);
                }
            }
        } catch (error) {
            //   console.error('Error fetching popup banner:', error);
        }
    };

    const checkSession = async (popup: Banner) => {
        try {
            const key = `popup_seen_${popup._id}_${user?._id || 'guest'}`;
            const hasSeen = await AsyncStorage.getItem(key);

            if (hasSeen) {
                const seenTime = parseInt(hasSeen, 10);
                const now = Date.now();
                if (now - seenTime < 60 * 60 * 1000) {
                    return;
                }
            }

            setCurrentPopup(popup);
            setModalVisible(true);
            // Wait a tick to show content for animation? 
            // Actually entering animation works immediately.
            setShowContent(true);

            await AsyncStorage.setItem(key, Date.now().toString());

        } catch (e) {
            console.error('Error checking popup session', e);
        }
    };

    const handleClose = () => {
        setShowContent(false);
        // Modal will be closed after animation finishes (manually via timeout or Reanimated callback)
        // However, Reanimated Exiting callback is tricky inside Modal if we don't unmount the view.
        // The "showContent" toggle will unmount the Animated View, triggering Exiting animation.
        // We need to wait for it to finish before closing Modal.
        setTimeout(() => {
            setModalVisible(false);
        }, 300); // 300ms matches animation duration
    };

    const handlePress = () => {
        if (currentPopup?.link) {
            if (currentPopup.link.startsWith('http')) {
                // handle http link
            } else {
                // handle internal link
            }
        }
        handleClose();
    };

    if (!currentPopup) return null;

    return (
        <Modal
            transparent
            visible={modalVisible}
            onRequestClose={handleClose}
            animationType="none" // We handle animation
        >
            {/* We use a full-screen view wrapper */}
            <View style={styles.overlayWrapper}>
                {/* Backdrop */}
                {showContent && (
                    <Animated.View
                        style={styles.backdrop}
                        entering={FadeIn.duration(300)}
                        exiting={FadeOut.duration(300)}
                    >
                        <TouchableOpacity style={StyleSheet.absoluteFill} onPress={handleClose} />
                    </Animated.View>
                )}

                {/* Content Container */}
                <View style={styles.containerWrapper} pointerEvents="box-none">
                    {showContent && (
                        <Animated.View
                            style={styles.container}
                            entering={ZoomIn.duration(300).springify().damping(12)}
                            exiting={ZoomOut.duration(200)}
                        >
                            <TouchableOpacity
                                style={styles.closeButton}
                                onPress={handleClose}
                                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                            >
                                <Ionicons name="close-circle" size={32} color="#fff" />
                            </TouchableOpacity>

                            <TouchableOpacity activeOpacity={0.9} onPress={handlePress}>
                                <Image
                                    source={{ uri: (currentPopup as any).imageMobile || currentPopup.image }}
                                    style={styles.image}
                                    resizeMode="contain"
                                />
                            </TouchableOpacity>
                        </Animated.View>
                    )}
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlayWrapper: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    backdrop: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.7)',
        zIndex: 1,
    },
    containerWrapper: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 2,
        width: '100%',
        height: '100%'
    },
    container: {
        width: width * 0.85,
        height: height * 0.6,
        justifyContent: 'center',
        alignItems: 'center',
        position: 'relative',
        zIndex: 10
    },
    image: {
        width: width * 0.85,
        height: width * 0.85 * 1.5,
        borderRadius: 12,
        maxWidth: '100%',
        maxHeight: '100%',
    },
    closeButton: {
        position: 'absolute',
        top: -40,
        right: 0,
        zIndex: 20,
        backgroundColor: 'rgba(0,0,0,0.5)',
        borderRadius: 20,
        width: 32,
        height: 32,
        alignItems: 'center',
        justifyContent: 'center'
    }
});

export default PopupBanner;

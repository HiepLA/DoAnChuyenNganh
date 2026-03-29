import { CameraView, CameraType, useCameraPermissions } from 'expo-camera';
import { useState } from 'react';
import { Button, StyleSheet, Text, TouchableOpacity, View, Alert, Dimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { confirmQr } from '../services/UserService';
import { Ionicons } from '@expo/vector-icons';

export default function QrScannerScreen() {
    const [facing, setFacing] = useState<CameraType>('back');
    const [permission, requestPermission] = useCameraPermissions();
    const [scanned, setScanned] = useState(false);
    const router = useRouter();

    if (!permission) {
        // Camera permissions are still loading.
        return <View />;
    }

    if (!permission.granted) {
        // Camera permissions are not granted yet.
        return (
            <View style={styles.container}>
                <Text style={styles.message}>We need your permission to show the camera</Text>
                <Button onPress={requestPermission} title="grant permission" />
            </View>
        );
    }

    const handleBarCodeScanned = async ({ type, data }: { type: string; data: string }) => {
        if (scanned) return;
        setScanned(true);

        // Check if data looks like a UUID or QR token
        if (data) {
            Alert.alert(
                "Xác nhận đăng nhập",
                "Bạn có muốn đăng nhập vào trình duyệt web không?",
                [
                    {
                        text: "Hủy",
                        onPress: () => setScanned(false),
                        style: "cancel"
                    },
                    {
                        text: "Đăng nhập",
                        onPress: async () => {
                            try {
                                await confirmQr(data);
                                Alert.alert("Thành công", "Đăng nhập web thành công!", [
                                    { text: "OK", onPress: () => router.back() }
                                ]);
                            } catch (error: any) {
                                Alert.alert("Lỗi", error.message || "Đăng nhập thất bại");
                                setScanned(false);
                            }
                        }
                    }
                ]
            );
        } else {
            setScanned(false);
        }
    };

    return (
        <View style={styles.container}>
            <CameraView
                style={styles.camera}
                facing={facing}
                onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
                barcodeScannerSettings={{
                    barcodeTypes: ["qr"],
                }}
            >
                <View style={styles.overlay}>
                    <View style={styles.header}>
                        <TouchableOpacity onPress={() => router.back()} style={styles.closeButton}>
                            <Ionicons name="close" size={30} color="white" />
                        </TouchableOpacity>
                        <Text style={styles.headerTitle}>Quét mã QR</Text>
                    </View>

                    <View style={styles.scannerWindow}>
                        <View style={styles.scannerFrame} />
                    </View>

                    <Text style={styles.helperText}>Di chuyển camera đến mã QR để đăng nhập</Text>
                </View>
            </CameraView>
        </View>
    );
}

const { width, height } = Dimensions.get('window');
const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        backgroundColor: '#000',
    },
    message: {
        textAlign: 'center',
        paddingBottom: 10,
        color: 'white'
    },
    camera: {
        flex: 1,
    },
    overlay: {
        flex: 1,
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingBottom: 50
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        width: '100%',
        paddingTop: 50,
        paddingLeft: 20,
    },
    closeButton: {
        padding: 10,
    },
    headerTitle: {
        color: 'white',
        fontSize: 18,
        fontWeight: '600',
        marginLeft: 10
    },
    scannerWindow: {
        alignItems: 'center',
        justifyContent: 'center',
        flex: 1
    },
    scannerFrame: {
        width: width * 0.7,
        height: width * 0.7,
        borderWidth: 2,
        borderColor: '#00FF00',
        backgroundColor: 'transparent',
        borderRadius: 20
    },
    helperText: {
        color: 'white',
        fontSize: 16,
        marginBottom: 50
    }
});

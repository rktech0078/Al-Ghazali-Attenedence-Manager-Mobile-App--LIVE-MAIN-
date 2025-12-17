import React, { useState, useEffect } from "react";
import { Text, View, StyleSheet, TouchableOpacity, Alert, Dimensions, Modal, TextInput, ActivityIndicator, Vibration } from "react-native";
import { CameraView, Camera } from "expo-camera";
import { useNavigation, useIsFocused } from '@react-navigation/native';
import { X, Zap, ZapOff, Keyboard } from 'lucide-react-native';
import { useAudioPlayer } from 'expo-audio';

import { db } from '../lib/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { COLORS } from '../theme/colors';

const { width } = Dimensions.get('window');
const SCAN_SIZE = 250;
const SUCCESS_SOUND_URL = 'https://actions.google.com/sounds/v1/alarms/beep_short.ogg';

export default function ScannerScreen() {
    const navigation = useNavigation();
    const isFocused = useIsFocused();
    const [hasPermission, setHasPermission] = useState(null);
    const [scanned, setScanned] = useState(false);
    const [torch, setTorch] = useState(false);
    const [zoom, setZoom] = useState(0);
    const [processing, setProcessing] = useState(false);
    const [manualModalVisible, setManualModalVisible] = useState(false);
    const [manualGr, setManualGr] = useState('');

    const player = useAudioPlayer(SUCCESS_SOUND_URL);

    useEffect(() => {
        if (isFocused) {
            setScanned(false);
            setProcessing(false);
            setZoom(0);
        }
    }, [isFocused]);

    useEffect(() => {
        (async () => {
            const { status } = await Camera.requestCameraPermissionsAsync();
            setHasPermission(status === "granted");
        })();
    }, []);

    const processGrNumber = async (grNumber) => {
        setProcessing(true);
        try {
            const { getStudentFromCache, isOnline, queueAttendance } = require('../lib/offline');
            const student = await getStudentFromCache(grNumber);

            if (!student) {
                Vibration.vibrate(400);
                Alert.alert("Not Found", `GR ${grNumber} not in cache.`, [
                    { text: "OK", onPress: resetScan }
                ]);
                return;
            }

            const today = new Date().toISOString().split('T')[0];
            const timestamp = Date.now();
            const record = {
                grNumber,
                studentName: student.fullName,
                class: student.admissionFor || 'N/A',
                rollNumber: student.rollNumber || 'N/A',
                photoUrl: student.photo?.asset?.url || null,
                date: today,
                timestamp
            };

            const online = await isOnline();

            if (!online) {
                await queueAttendance(record);
                Vibration.vibrate(100);
                Alert.alert("Saved Offline", `${student.fullName} saved locally.`, [{ text: "OK", onPress: resetScan }]);
            } else {
                const studentRef = doc(db, 'attendance', String(grNumber), 'history', today);
                const snapshot = await getDoc(studentRef);

                if (snapshot.exists()) {
                    Vibration.vibrate([0, 100, 50, 100]);
                    Alert.alert("Already Marked", `${student.fullName} already present.`, [{ text: "OK", onPress: resetScan }]);
                    return;
                }

                await setDoc(studentRef, { status: 'present', timestamp, studentName: student.fullName, class: student.admissionFor || 'N/A', grNumber });
                await setDoc(doc(db, 'daily_attendance', `${today}_${grNumber}`), record);

                Vibration.vibrate(100);
                player.play();
                Alert.alert("Success", `${student.fullName} marked!`, [
                    { text: "Next", onPress: resetScan },
                    { text: "Dashboard", onPress: () => { resetScan(); navigation.navigate('Dashboard'); } }
                ]);
            }
        } catch (error) {
            Vibration.vibrate(400);
            Alert.alert("Error", error.message, [{ text: "OK", onPress: resetScan }]);
        }
    };

    const resetScan = () => {
        setScanned(false);
        setProcessing(false);
        setManualGr('');
    };

    const handleBarCodeScanned = async ({ data }) => {
        if (processing || scanned) return;
        setScanned(true);
        const match = data.match(/GR\s*N?O?\.?\s*[:\-\s]?\s*(\d+)/i);
        if (!match) {
            Alert.alert("Parse Error", "GR No not found.", [{ text: "Retry", onPress: resetScan }]);
            return;
        }
        await processGrNumber(match[1]);
    };

    const handleManualSubmit = () => {
        if (!manualGr.trim()) return;
        setManualModalVisible(false);
        setScanned(true);
        processGrNumber(manualGr.trim());
    };

    if (hasPermission === null) return <View style={styles.center}><Text>Requesting camera...</Text></View>;
    if (hasPermission === false) return <View style={styles.center}><Text>No camera access</Text></View>;

    return (
        <View style={styles.container}>
            {/* Camera */}
            {/* Camera - Only render when focused to prevent freezing */}
            {isFocused && (
                <CameraView
                    style={StyleSheet.absoluteFill}
                    enableTorch={torch}
                    zoom={zoom}
                    autoFocus="on"
                    onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
                    barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                />
            )}

            {/* Dim Overlay with Cutout */}
            <View style={styles.overlay}>
                <View style={styles.dimArea} />
                <View style={styles.middleRow}>
                    <View style={styles.dimArea} />
                    <View style={styles.scanBox}>
                        {/* Top-Left */}
                        <View style={[styles.cornerBase, { top: -2, left: -2, borderTopWidth: 4, borderLeftWidth: 4 }]} />
                        {/* Top-Right */}
                        <View style={[styles.cornerBase, { top: -2, right: -2, borderTopWidth: 4, borderRightWidth: 4 }]} />
                        {/* Bottom-Left */}
                        <View style={[styles.cornerBase, { bottom: -2, left: -2, borderBottomWidth: 4, borderLeftWidth: 4 }]} />
                        {/* Bottom-Right */}
                        <View style={[styles.cornerBase, { bottom: -2, right: -2, borderBottomWidth: 4, borderRightWidth: 4 }]} />
                    </View>
                    <View style={styles.dimArea} />
                </View>
                <View style={styles.dimArea} />
            </View>

            {/* Top Buttons */}
            <View style={styles.topBar}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.btn}>
                    <X color="white" size={26} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setTorch(t => !t)} style={[styles.btn, torch && { backgroundColor: '#facc15' }]}>
                    {torch ? <Zap color="black" size={22} /> : <ZapOff color="white" size={22} />}
                </TouchableOpacity>
            </View>

            {/* Bottom Controls */}
            <View style={styles.bottomBar}>
                <Text style={styles.hint}>Align QR Code</Text>
                <View style={styles.zoomRow}>
                    {[0, 0.15, 0.35].map((z, i) => (
                        <TouchableOpacity key={i} onPress={() => setZoom(z)} style={[styles.zoomBtn, zoom === z && styles.zoomActive]}>
                            <Text style={[styles.zoomTxt, zoom === z && { color: '#fff' }]}>{['1x', '1.5x', '2x'][i]}</Text>
                        </TouchableOpacity>
                    ))}
                </View>
                <TouchableOpacity onPress={() => setManualModalVisible(true)} style={styles.manualBtn}>
                    <Keyboard color="white" size={18} />
                    <Text style={styles.manualTxt}>Enter GR</Text>
                </TouchableOpacity>
            </View>

            {/* Loading */}
            {processing && (
                <View style={styles.loading}>
                    <ActivityIndicator size="large" color={COLORS.primary} />
                    <Text style={{ color: '#fff', marginTop: 10 }}>Processing...</Text>
                </View>
            )}

            {/* Manual Modal */}
            <Modal visible={manualModalVisible} transparent animationType="fade" onRequestClose={() => setManualModalVisible(false)}>
                <View style={styles.modalBg}>
                    <View style={styles.modalCard}>
                        <Text style={styles.modalTitle}>Enter GR Number</Text>
                        <TextInput
                            style={styles.modalInput}
                            value={manualGr}
                            onChangeText={setManualGr}
                            placeholder="e.g. 4291"
                            keyboardType="numeric"
                            autoFocus
                        />
                        <View style={styles.modalBtns}>
                            <TouchableOpacity onPress={() => setManualModalVisible(false)} style={styles.cancelBtn}>
                                <Text style={{ color: '#555' }}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity onPress={handleManualSubmit} style={styles.submitBtn}>
                                <Text style={{ color: '#fff', fontWeight: 'bold' }}>Submit</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#000' },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' },

    overlay: { ...StyleSheet.absoluteFillObject },
    dimArea: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
    middleRow: { flexDirection: 'row', height: SCAN_SIZE },
    scanBox: { width: SCAN_SIZE, height: SCAN_SIZE, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)' },
    cornerBase: { position: 'absolute', width: 28, height: 28, borderColor: COLORS.primary },

    topBar: { position: 'absolute', top: 50, left: 20, right: 20, flexDirection: 'row', justifyContent: 'space-between' },
    btn: { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },

    bottomBar: { position: 'absolute', bottom: 40, left: 0, right: 0, alignItems: 'center' },
    hint: { color: 'rgba(255,255,255,0.7)', fontSize: 14, marginBottom: 16 },
    zoomRow: { flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 24, padding: 4, marginBottom: 20 },
    zoomBtn: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 18 },
    zoomActive: { backgroundColor: COLORS.primary },
    zoomTxt: { color: 'rgba(255,255,255,0.6)', fontSize: 13, fontWeight: '600' },
    manualBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.primary, paddingHorizontal: 22, paddingVertical: 14, borderRadius: 28 },
    manualTxt: { color: '#fff', fontWeight: 'bold', marginLeft: 8 },

    loading: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', alignItems: 'center' },

    modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: 20 },
    modalCard: { width: '100%', maxWidth: 300, backgroundColor: '#fff', borderRadius: 20, padding: 24, alignItems: 'center' },
    modalTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 16 },
    modalInput: { width: '100%', height: 50, borderWidth: 1, borderColor: '#ddd', borderRadius: 12, textAlign: 'center', fontSize: 20, marginBottom: 20 },
    modalBtns: { flexDirection: 'row', gap: 12 },
    cancelBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, backgroundColor: '#eee', alignItems: 'center' },
    submitBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, backgroundColor: COLORS.primary, alignItems: 'center' },
});

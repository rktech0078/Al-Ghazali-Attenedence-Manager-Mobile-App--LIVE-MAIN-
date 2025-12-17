import React, { useEffect, useRef } from 'react';
import { View, Text, Image, Animated, Dimensions, StyleSheet, ActivityIndicator } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { auth } from '../lib/firebase';
import { COLORS } from '../theme/colors';

const { width } = Dimensions.get('window');

export default function SplashScreen() {
    const navigation = useNavigation();
    const fadeAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        // Fade In Logo
        Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
        }).start();

        // Check Auth Status & Session Validity
        const checkAuth = async () => {
            // Artificial delay for splash feeling (min 2 seconds)
            await new Promise(resolve => setTimeout(resolve, 2000));

            const unsubscribe = onAuthStateChanged(auth, async (user) => {
                try {
                    if (user) {
                        const expiryString = await AsyncStorage.getItem('session_expiry');

                        if (expiryString) {
                            const expiryTime = parseInt(expiryString, 10);

                            if (Date.now() > expiryTime) {
                                // Session Expired
                                console.log("Session Expired, logging out.");
                                await signOut(auth);
                                await AsyncStorage.removeItem('session_expiry');
                                navigation.replace('Login');
                            } else {
                                // Session Valid
                                console.log("Session Valid, navigating to Dashboard.");
                                navigation.replace('Dashboard');
                            }
                        } else {
                            // No expiry set (legacy login or error), default to stay logged in or logout?
                            // Let's assume valid for now to avoid accidental logout updates, 
                            // OR treat as 1-day default. Let's keep logged in for smooth migration.
                            console.log("No expiry found, assuming valid.");
                            navigation.replace('Dashboard');
                        }
                    } else {
                        // No user
                        navigation.replace('Login');
                    }
                } catch (e) {
                    console.error("Auth Check Error:", e);
                    navigation.replace('Login');
                }
            });

            return unsubscribe; // Return cleanup
        };

        checkAuth();

    }, []);

    return (
        <View style={styles.container}>
            <StatusBar style="dark" />

            {/* Logo Section */}
            <Animated.View style={[styles.logoContainer, { opacity: fadeAnim }]}>
                {/* Removed Circle Container to blend logo with background */}
                <Image
                    source={require('../assets/logo.png')}
                    style={styles.logo}
                    resizeMode="contain"
                />
                <Text style={styles.schoolName}>AL-GHAZALI HIGH SCHOOL</Text>
                <Text style={styles.subtitle}>ATTENDANCE MANAGER</Text>
            </Animated.View>

            {/* Bottom Loader */}
            <View style={styles.bottomContainer}>
                {/* Round Activity Indicator (Dotted style on iOS, Circular on Android) */}
                <ActivityIndicator size="large" color={COLORS.primary} />
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#FFFFFF', // Pure White
        justifyContent: 'center',
        alignItems: 'center',
    },
    logoContainer: {
        alignItems: 'center',
        marginBottom: 80,
    },
    logo: {
        width: 180, // Slightly larger
        height: 180,
        marginBottom: 20,
    },
    schoolName: {
        fontSize: 22,
        fontWeight: 'bold',
        color: '#1F2937',
        textAlign: 'center',
        letterSpacing: 1,
    },
    subtitle: {
        marginTop: 8,
        fontSize: 14,
        color: '#9CA3AF',
        letterSpacing: 2,
        fontWeight: '500',
    },
    bottomContainer: {
        position: 'absolute',
        bottom: 80,
        alignItems: 'center',
    },
});

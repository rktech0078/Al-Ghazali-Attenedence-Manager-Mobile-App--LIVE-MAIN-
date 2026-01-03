import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView, Dimensions, Image, Animated, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Mail, Lock, CheckSquare, Square, Eye, EyeOff, Fingerprint } from 'lucide-react-native';
import * as LocalAuthentication from 'expo-local-authentication';

import { AuthService } from '../services/auth.service';
import { COLORS } from '../theme/colors';
import InputField from '../components/InputField';

const { height } = Dimensions.get('window');

export default function LoginScreen() {
    const navigation = useNavigation();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [rememberMe, setRememberMe] = useState(false);

    // Refs for keyboard navigation
    const passwordRef = useRef(null);

    // Fade Animation
    const fadeAnim = useRef(new Animated.Value(0)).current;

    // Biometric State
    const [isBiometricSupported, setIsBiometricSupported] = useState(false);

    useEffect(() => {
        Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
        }).start();

        checkBiometricAvailability();
    }, []);

    const checkBiometricAvailability = async () => {
        const compatible = await LocalAuthentication.hasHardwareAsync();
        const enrolled = await LocalAuthentication.isEnrolledAsync();
        const credentials = await AuthService.getBiometricCredentials();

        if (compatible && enrolled && credentials) {
            setIsBiometricSupported(true);
            // Auto-prompt on load for seamless experience
            handleBiometricLogin();
        }
    };

    const handleBiometricLogin = async () => {
        try {
            const result = await LocalAuthentication.authenticateAsync({
                promptMessage: 'Login with Biometrics',
                disableDeviceFallback: false,
            });

            if (result.success) {
                const credentials = await AuthService.getBiometricCredentials();
                if (credentials) {
                    setEmail(credentials.email);
                    setPassword(credentials.password);
                    setLoading(true);
                    // Slight delay to show fields filled
                    setTimeout(() => autoLogin(credentials.email, credentials.password), 500);
                }
            }
        } catch (err) {
            console.log(err);
        }
    };

    const autoLogin = async (e, p) => {
        try {
            await AuthService.login(e, p, true);
            navigation.replace('Dashboard');
        } catch (error) {
            setError("Biometric Login Failed. Please enter password.");
            setLoading(false);
        }
    };

    const handleLogin = async () => {
        if (!email || !password) {
            setError("Please fill in all fields");
            return;
        }

        setError(null);
        setLoading(true);

        try {
            await AuthService.login(email, password, rememberMe);
            if (rememberMe) {
                // If remember me is on, we also update biometric prefs
                await AuthService.enableBiometric(email, password);
            }
            navigation.replace('Dashboard');
        } catch (error) {
            console.error(error);
            let msg = "Login failed. Please try again.";
            if (error.code === 'auth/invalid-email') msg = "Invalid email address.";
            if (error.code === 'auth/user-not-found') msg = "User not found.";
            if (error.code === 'auth/wrong-password') msg = "Incorrect password.";
            setError(msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView className="flex-1 bg-white">
            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                style={{ flex: 1 }}
            >
                <ScrollView
                    contentContainerStyle={{ flexGrow: 1 }}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    <View className="flex-1 px-8 justify-center">
                        {/* Header Section */}
                        <Animated.View
                            style={{
                                opacity: fadeAnim,
                                alignItems: 'center',
                                marginBottom: 30
                            }}
                        >
                            {/* Adjusted Logo Container: reduced padding significantly */}
                            <View className="bg-emerald-50 p-3 rounded-full mb-6 shadow-sm shadow-emerald-100">
                                <Image
                                    source={require('../assets/logo.png')}
                                    style={{ width: 130, height: 130 }}
                                    resizeMode="contain"
                                />
                            </View>
                            <Text className="text-3xl font-extrabold text-gray-900 mb-2 tracking-tight text-center">
                                Welcome Back
                            </Text>
                            <Text className="text-gray-500 text-base text-center font-medium px-4">
                                Manage attendance efficiently for <Text className="text-emerald-600 font-bold">Al-Ghazali High School</Text>
                            </Text>
                        </Animated.View>

                        {/* Form Section */}
                        <Animated.View
                            style={{ opacity: fadeAnim }}
                            className="space-y-6"
                        >
                            {error && (
                                <View className="bg-red-50 p-4 rounded-xl border border-red-100 flex-row items-center justify-center">
                                    <View className="w-2 h-2 rounded-full bg-red-500 mr-2" />
                                    <Text className="text-red-600 font-medium text-sm">{error}</Text>
                                </View>
                            )}

                            <View className="space-y-4">
                                <View>
                                    <Text className="text-gray-700 font-bold mb-2 ml-1 text-sm uppercase tracking-wide">Email Address</Text>
                                    <InputField
                                        placeholder="name@school.edu"
                                        value={email}
                                        onChangeText={(text) => { setEmail(text); setError(null); }}
                                        keyboardType="email-address"
                                        icon={<Mail size={20} color={COLORS.gray} />}
                                        autoCapitalize="none"
                                        returnKeyType="next"
                                        onSubmitEditing={() => passwordRef.current?.focus()}
                                        blurOnSubmit={false}
                                        autoComplete="email"
                                        textContentType="emailAddress" // For Password Managers
                                        containerStyle={{ borderRadius: 12, backgroundColor: '#F9FAFB' }}
                                    />
                                </View>

                                <View>
                                    <Text className="text-gray-700 font-bold mb-2 ml-1 text-sm uppercase tracking-wide">Password</Text>
                                    <InputField
                                        ref={passwordRef}
                                        placeholder="Enter your password"
                                        value={password}
                                        onChangeText={(text) => { setPassword(text); setError(null); }}
                                        secureTextEntry={!showPassword}
                                        icon={<Lock size={20} color={COLORS.gray} />}
                                        returnKeyType="done"
                                        onSubmitEditing={handleLogin}
                                        autoComplete="password"
                                        textContentType="password" // For Password Managers
                                        containerStyle={{ borderRadius: 12, backgroundColor: '#F9FAFB' }}
                                        rightIcon={
                                            <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                                                {showPassword ? (
                                                    <EyeOff size={20} color={COLORS.gray} />
                                                ) : (
                                                    <Eye size={20} color={COLORS.gray} />
                                                )}
                                            </TouchableOpacity>
                                        }
                                    />
                                </View>
                            </View>

                            {/* Remember Me */}
                            <View className="flex-row items-center justify-between mt-2">
                                <TouchableOpacity
                                    className="flex-row items-center py-2"
                                    onPress={() => setRememberMe(!rememberMe)}
                                    activeOpacity={0.7}
                                >
                                    {rememberMe ? (
                                        <CheckSquare size={22} color={COLORS.primary} />
                                    ) : (
                                        <Square size={22} color={COLORS.gray} />
                                    )}
                                    <Text className="ml-2 text-gray-600 font-semibold selection:text-emerald-500">
                                        Keep me logged in
                                    </Text>
                                </TouchableOpacity>
                            </View>

                            {/* Login Button with Circular Loader */}
                            <View className="mt-2">
                                <TouchableOpacity
                                    onPress={handleLogin}
                                    disabled={loading}
                                    className={`bg-emerald-600 h-14 rounded-xl flex-row justify-center items-center shadow-md shadow-emerald-200 ${loading ? 'opacity-80' : ''}`}
                                >
                                    {loading ? (
                                        <ActivityIndicator size="small" color="white" />
                                    ) : (
                                        <Text className="text-white font-bold text-lg">Sign In</Text>
                                    )}
                                </TouchableOpacity>
                            </View>

                            {/* Biometric Button */}
                            {isBiometricSupported && !loading && (
                                <View className="items-center mt-2">
                                    <TouchableOpacity
                                        onPress={handleBiometricLogin}
                                        className="bg-gray-100 p-4 rounded-full border border-gray-200"
                                    >
                                        <Fingerprint size={32} color={COLORS.primary} />
                                    </TouchableOpacity>
                                    <Text className="text-gray-400 text-xs mt-2 font-medium">Touch to Login</Text>
                                </View>
                            )}
                        </Animated.View>
                    </View>

                    {/* Developer Credit Footer - Restored */}
                    <View className="items-center pb-8 pt-4">
                        <Text className="text-gray-400 text-xs font-semibold">Developed by Abdul Rafay Khan</Text>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, RefreshControl, Alert, Modal, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { ScanLine, Users, History, ChevronRight, LogOut, TrendingUp, Cloud, Edit2, UserPlus, CheckCircle2, Calendar } from 'lucide-react-native';
import { collection, query, where, onSnapshot, getCountFromServer } from 'firebase/firestore';
import * as Haptics from 'expo-haptics';

import { auth, db } from '../lib/firebase';
import { COLORS } from '../theme/colors';

import { AuthService } from '../services/auth.service';
import { AttendanceService } from '../services/attendance.service';
import { StudentService } from '../services/student.service';
import { HolidayService } from '../services/holiday.service';

import Skeleton from '../components/Skeleton';
import InputField from '../components/InputField';
import PrimaryButton from '../components/PrimaryButton';

export default function DashboardScreen() {
    const navigation = useNavigation();

    // Stats
    const [todayPresent, setTodayPresent] = useState(0);
    const [totalStudents, setTotalStudents] = useState(0);
    const [nextHoliday, setNextHoliday] = useState(null);

    // UI States
    const [refreshing, setRefreshing] = useState(false);
    const [loading, setLoading] = useState(true);
    const [showProfileModal, setShowProfileModal] = useState(false);
    const [showNameModal, setShowNameModal] = useState(false);

    // Sync States
    const [isSyncing, setIsSyncing] = useState(false);
    const [pendingCount, setPendingCount] = useState(0);

    // User State
    const [user, setUser] = useState(auth.currentUser);
    const [newName, setNewName] = useState('');
    const [updatingName, setUpdatingName] = useState(false);

    useEffect(() => {
        if (auth.currentUser && !auth.currentUser.displayName) {
            setShowNameModal(true);
        }
        setUser(auth.currentUser);

        loadInitialData();
    }, []);

    const loadInitialData = async () => {
        await Promise.all([
            fetchTotals(),
            checkPendingSync(),
            fetchNextHoliday()
        ]);
        setLoading(false);
    };

    const checkPendingSync = async () => {
        const count = await AttendanceService.getPendingCount();
        setPendingCount(count);
    };

    const fetchTotals = async () => {
        const students = await StudentService.fetchAll();
        if (students) setTotalStudents(students.length);
    };

    const fetchNextHoliday = async () => {
        const holidays = await HolidayService.getHolidays();
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const sorted = Object.values(holidays)
            .map(h => ({ ...h, dateObj: new Date(h.date) }))
            .filter(h => h.dateObj >= today)
            .sort((a, b) => a.dateObj - b.dateObj);

        if (sorted.length > 0) {
            setNextHoliday(sorted[0]);
        } else {
            setNextHoliday(null);
        }
    };

    // Re-fetch holidays when screen is focused (e.g. coming back from HolidaysScreen)
    useFocusEffect(
        useCallback(() => {
            fetchNextHoliday();
        }, [])
    );

    // Realtime Attendance Listener
    useEffect(() => {
        const today = new Date().toISOString().split('T')[0];
        const attendanceQ = query(collection(db, "daily_attendance"), where("date", "==", today));

        const unsubscribe = onSnapshot(attendanceQ, (snapshot) => {
            setTodayPresent(snapshot.size);
        }, (error) => {
            console.log("Listen error", error);
        });

        return () => unsubscribe();
    }, []);

    const onRefresh = async () => {
        setRefreshing(true);
        // Force refresh count from server
        const today = new Date().toISOString().split('T')[0];
        const attendanceQ = query(collection(db, "daily_attendance"), where("date", "==", today));
        const snapshot = await getCountFromServer(attendanceQ);
        setTodayPresent(snapshot.data().count);

        await fetchTotals();
        await checkPendingSync();
        setRefreshing(false);
    };

    const handleSync = async () => {
        setIsSyncing(true);
        try {
            const result = await AttendanceService.sync();
            if (result > 0) {
                Alert.alert("Sync Complete", `Successfully uploaded ${result} records.`);
            } else {
                Alert.alert("Up to Date", "No pending records to sync.");
            }
            await checkPendingSync();
        } catch (error) {
            Alert.alert("Sync Failed", "Check internet connection.");
        } finally {
            setIsSyncing(false);
        }
    };

    const handleUpdateName = async () => {
        if (!newName.trim()) return;
        setUpdatingName(true);
        try {
            const updatedUser = await AuthService.updateProfile(auth.currentUser, newName);
            setUser(updatedUser);
            setShowNameModal(false);
            Alert.alert("Success", "Profile updated!");
        } catch (error) {
            console.error(error);
            Alert.alert("Error", "Could not update name.");
        } finally {
            setUpdatingName(false);
        }
    };

    const handleLogout = async () => {
        try {
            setShowProfileModal(false);
            await AuthService.logout();
            navigation.replace("Login");
        } catch (error) {
            Alert.alert("Error", "Failed to logout");
        }
    };

    return (
        <View className="flex-1 bg-gray-50">
            {/* Modern Gradient-like Header */}
            <View className="bg-emerald-700 pt-12 pb-5 px-5 rounded-b-[32px] shadow-xl shadow-emerald-900/20 z-50 overflow-hidden relative">
                {/* Decorative Circles */}
                <View className="absolute top-0 right-0 w-64 h-64 bg-emerald-600 rounded-full -mr-16 -mt-16 opacity-50" />
                <View className="absolute bottom-0 left-0 w-32 h-32 bg-emerald-500 rounded-full -ml-10 -mb-10 opacity-30" />

                <View className="flex-row justify-between items-start mb-5 relative z-10">
                    <View>
                        <Text className="text-emerald-100 text-xs font-medium tracking-wider uppercase">Today's Overview</Text>
                        <Text className="text-2xl font-extrabold text-white mt-0.5 tracking-tight">Dashboard</Text>
                    </View>

                    <View className="flex-row items-center space-x-3">
                        {/* Cloud Sync Button */}
                        <TouchableOpacity
                            onPress={handleSync}
                            disabled={isSyncing}
                            className={`p-2.5 rounded-2xl border ${pendingCount > 0 ? 'bg-amber-500/20 border-amber-400/50' : 'bg-white/10 border-white/20'}`}
                        >
                            {isSyncing ? (
                                <ActivityIndicator size="small" color="white" />
                            ) : (
                                <View>
                                    <Cloud color={pendingCount > 0 ? '#FBBF24' : 'white'} size={24} />
                                    {pendingCount > 0 && (
                                        <View className="absolute -top-1.5 -right-1.5 bg-red-500 w-4 h-4 rounded-full border-2 border-emerald-700 items-center justify-center">
                                            <Text className="text-[8px] text-white font-bold">{pendingCount}</Text>
                                        </View>
                                    )}
                                </View>
                            )}
                        </TouchableOpacity>

                        {/* Profile Button */}
                        <TouchableOpacity
                            onPress={() => setShowProfileModal(true)}
                            className="bg-white/10 p-2.5 rounded-2xl border border-white/20 active:bg-white/20"
                        >
                            <Users color="white" size={24} />
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Stats Cards in Header */}
                <View className="relative z-10">
                    {/* Row 1: Key Metrics (Present & Total) */}
                    <View className="flex-row space-x-3">
                        {/* Present Card */}
                        <TouchableOpacity
                            className="flex-1 bg-white/10 p-3 rounded-2xl border border-white/10 backdrop-blur-md active:bg-white/20"
                            onPress={() => navigation.navigate('AttendanceList')}
                        >
                            <View className="flex-row items-center space-x-2 mb-3">
                                <View className="bg-emerald-400/20 p-1.5 rounded-lg">
                                    <CheckCircle2 color="#34D399" size={16} />
                                </View>
                                <Text className="text-emerald-50 font-medium">Present</Text>
                            </View>
                            {loading && todayPresent === 0 ? (
                                <Skeleton width={60} height={36} />
                            ) : (
                                <Text className="text-3xl font-black text-white">{todayPresent}</Text>
                            )}
                            <Text className="text-emerald-200/60 text-xs mt-1">Checked in today</Text>
                        </TouchableOpacity>

                        {/* Total Card */}
                        <TouchableOpacity
                            className="flex-1 bg-white/10 p-3 rounded-2xl border border-white/10 backdrop-blur-md active:bg-white/20"
                            onPress={() => navigation.navigate('StudentList')}
                        >
                            <View className="flex-row items-center space-x-2 mb-3">
                                <View className="bg-blue-400/20 p-1.5 rounded-lg">
                                    <Users color="#60A5FA" size={16} />
                                </View>
                                <Text className="text-emerald-50 font-medium">Total</Text>
                            </View>
                            {loading ? (
                                <Skeleton width={60} height={36} />
                            ) : (
                                <Text className="text-3xl font-black text-white">{totalStudents}</Text>
                            )}
                            <Text className="text-emerald-200/60 text-xs mt-1">Registered students</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>

            {/* Content Body */}
            <ScrollView
                className="flex-1 px-6 pt-5"
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />}
                showsVerticalScrollIndicator={false}
            >
                {/* Upcoming Holiday Banner (Outside Header) */}
                {nextHoliday && (
                    <TouchableOpacity
                        className="bg-amber-50 p-4 rounded-2xl border border-amber-200 mb-5 flex-row items-center justify-between active:bg-amber-100"
                        onPress={() => navigation.navigate('Holidays')}
                    >
                        <View className="flex-row items-center flex-1">
                            <View className="bg-amber-100 p-2.5 rounded-xl mr-3">
                                <Calendar color="#D97706" size={22} />
                            </View>
                            <View className="flex-1">
                                <Text className="text-amber-800 text-[10px] font-bold uppercase tracking-wider">Upcoming Holiday</Text>
                                <Text className="text-amber-900 font-bold text-base" numberOfLines={1}>{nextHoliday.name}</Text>
                            </View>
                        </View>
                        <View className="bg-amber-200 px-3 py-1.5 rounded-lg">
                            <Text className="text-amber-900 font-bold text-sm">
                                {Math.ceil((new Date(nextHoliday.date) - new Date()) / (1000 * 60 * 60 * 24))}d
                            </Text>
                        </View>
                    </TouchableOpacity>
                )}

                <Text className="text-lg font-bold text-gray-800 mb-5">Quick Actions</Text>

                <View className="flex-row justify-between mb-6">
                    <TouchableOpacity
                        className="w-[48%] bg-white p-6 rounded-[24px] items-center shadow-lg shadow-gray-200 border border-gray-50 active:scale-95 transition-transform"
                        onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                            navigation.navigate('Scanner');
                        }}
                    >
                        <View className="bg-emerald-50 p-5 rounded-full mb-4 group-active:bg-emerald-100">
                            <ScanLine color={COLORS.primary} size={32} strokeWidth={2.5} />
                        </View>
                        <Text className="text-gray-900 font-bold text-base">Scan QR</Text>
                        <Text className="text-gray-400 text-xs mt-1 text-center">Mark attendance</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        className="w-[48%] bg-white p-6 rounded-[24px] items-center shadow-lg shadow-gray-200 border border-gray-50 active:scale-95 transition-transform"
                        onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            navigation.navigate('StudentList');
                        }}
                    >
                        <View className="bg-blue-50 p-5 rounded-full mb-4 group-active:bg-blue-100">
                            <Users color="#3B82F6" size={32} strokeWidth={2.5} />
                        </View>
                        <Text className="text-gray-900 font-bold text-base">Directory</Text>
                        <Text className="text-gray-400 text-xs mt-1 text-center">View all students</Text>
                    </TouchableOpacity>
                </View>

                {/* Holiday Button */}
                <TouchableOpacity
                    className="w-full bg-white p-5 rounded-[24px] flex-row items-center shadow-lg shadow-gray-200 border border-gray-50 mb-4 active:opacity-90"
                    onPress={() => navigation.navigate('Holidays')}
                >
                    <View className="bg-amber-50 p-4 rounded-2xl mr-4">
                        <Calendar color="#D97706" size={24} strokeWidth={2.5} />
                    </View>
                    <View className="flex-1">
                        <Text className="text-gray-900 font-bold text-lg">Events & Holidays</Text>
                        <Text className="text-gray-500 text-sm">Manage school calendar</Text>
                    </View>
                    <View className="bg-gray-50 p-2 rounded-full">
                        <ChevronRight color="#9CA3AF" size={20} />
                    </View>
                </TouchableOpacity>

                {/* Full Width Action */}
                <TouchableOpacity
                    className="w-full bg-white p-5 rounded-[24px] flex-row items-center shadow-lg shadow-gray-200 border border-gray-50 mb-10 active:opacity-90"
                    onPress={() => navigation.navigate('AttendanceList')}
                >
                    <View className="bg-purple-50 p-4 rounded-2xl mr-4">
                        <History color="#8B5CF6" size={24} strokeWidth={2.5} />
                    </View>
                    <View className="flex-1">
                        <Text className="text-gray-900 font-bold text-lg">History Log</Text>
                        <Text className="text-gray-500 text-sm">View past dates & records</Text>
                    </View>
                    <View className="bg-gray-50 p-2 rounded-full">
                        <ChevronRight color="#9CA3AF" size={20} />
                    </View>
                </TouchableOpacity>

                <View className="mb-8 items-center opacity-60">
                    <Text className="text-gray-400 text-[10px] font-bold tracking-widest uppercase text-center">Developed by Abdul Rafay Khan</Text>
                    <Text className="text-gray-400 text-[9px] font-medium text-center mt-1">Under the supervision of Al-Ghazali High School & Mahad Usman Bin Affan</Text>
                </View>
                <View className="h-20" />
            </ScrollView>

            {/* Profile Modal */}
            {showProfileModal && (
                <TouchableOpacity
                    style={{ position: 'absolute', inset: 0, zIndex: 100 }}
                    activeOpacity={1}
                    onPress={() => setShowProfileModal(false)}
                >
                    <View className="absolute top-28 right-6 bg-white rounded-3xl p-5 shadow-2xl shadow-gray-400 w-72 border border-gray-100 animate-in fade-in slide-in-from-top-4">
                        <View className="items-center mb-6">
                            <View className="bg-emerald-100 p-4 rounded-full mb-3">
                                <Users color={COLORS.primary} size={32} />
                            </View>
                            <Text className="text-lg font-bold text-gray-900">{user?.displayName || "Admin User"}</Text>
                            <Text className="text-sm text-gray-500">{user?.email}</Text>
                        </View>

                        <View className="space-y-2">
                            <TouchableOpacity
                                onPress={() => {
                                    setNewName(user?.displayName || '');
                                    setShowProfileModal(false);
                                    setShowNameModal(true);
                                }}
                                className="flex-row items-center bg-gray-50 p-3 rounded-xl"
                            >
                                <Edit2 size={18} color="#4B5563" />
                                <Text className="ml-3 text-gray-700 font-medium">Edit Profile Name</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={handleLogout}
                                className="flex-row items-center bg-red-50 p-3 rounded-xl"
                            >
                                <LogOut size={18} color="#EF4444" />
                                <Text className="ml-3 text-red-900 font-bold">Sign Out</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </TouchableOpacity>
            )}

            {/* Name Edit Modal */}
            <Modal visible={showNameModal} transparent animationType="fade" statusBarTranslucent>
                <View className="flex-1 bg-black/60 justify-center items-center px-6">
                    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} className="w-full">
                        <View className="bg-white p-6 rounded-3xl w-full shadow-2xl">
                            <Text className="text-xl font-bold text-gray-900 text-center mb-2">Update Profile</Text>
                            <Text className="text-gray-500 text-center text-sm mb-6">Enter your name for the display.</Text>

                            <InputField
                                placeholder="Full Name"
                                value={newName}
                                onChangeText={setNewName}
                                icon={<Users size={20} color={COLORS.gray} />}
                            />

                            <View className="mt-6">
                                <PrimaryButton title="Save Changes" onPress={handleUpdateName} isLoading={updatingName} />
                            </View>

                            {!auth.currentUser?.displayName && (
                                <Text className="text-red-400 text-xs text-center mt-4">* Name is required</Text>
                            )}
                        </View>
                    </KeyboardAvoidingView>
                </View>
            </Modal>
        </View>
    );
}

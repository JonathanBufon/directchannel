import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, IconName } from '../components/atoms/Icon';
import { GroupsScreen } from '../screens/groups/GroupsScreen';
import { ConversationsScreen } from '../screens/messages/ConversationsScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';
import { colors } from '../theme';
import { MainTabParamList } from '../types/navigation';
const Tab = createBottomTabNavigator<MainTabParamList>();
const icons: Record<keyof MainTabParamList, IconName> = {
    Conversations: 'chat',
    Groups: 'group',
    Profile: 'user',
};
export const MainTabNavigator: React.FC = () => {
    const insets = useSafeAreaInsets();
    return (
        <Tab.Navigator
            initialRouteName="Conversations"
            screenOptions={({ route }) => ({
                headerShown: false,
                tabBarActiveTintColor: colors.primary,
                tabBarInactiveTintColor: colors.textSecondary,
                tabBarStyle: {
                    backgroundColor: colors.surface,
                    borderTopColor: colors.border,
                    height: 66 + insets.bottom,
                    paddingBottom: Math.max(insets.bottom, 6),
                    paddingTop: 8,
                    elevation: 0,
                },
                tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
                tabBarIcon: ({ focused, color }) => (
                    <View
                        style={{
                            width: 48,
                            height: 30,
                            borderRadius: 12,
                            backgroundColor: focused
                                ? colors.protection
                                : 'transparent',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <Icon
                            name={icons[route.name]}
                            color={color}
                            size={21}
                        />
                    </View>
                ),
            })}
        >
            <Tab.Screen
                name="Conversations"
                component={ConversationsScreen}
                options={{ tabBarLabel: 'Conversas' }}
            />
            <Tab.Screen
                name="Groups"
                component={GroupsScreen}
                options={{ tabBarLabel: 'Grupos' }}
            />
            <Tab.Screen
                name="Profile"
                component={ProfileScreen}
                options={{ tabBarLabel: 'Perfil' }}
            />
        </Tab.Navigator>
    );
};

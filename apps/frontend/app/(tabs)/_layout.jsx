import React from 'react';
import { Tabs } from 'expo-router';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MessageSquare, PlusCircle, Search, User } from 'lucide-react-native';
import { useAppTheme } from '../../constants/theme';

function TabIcon({ Icon, focused, colors }) {
  return (
    <View
      style={{
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 999,
        backgroundColor: focused ? colors.primaryBg : 'transparent',
      }}
    >
      <Icon size={19} color={focused ? colors.primaryText : colors.textMuted} />
    </View>
  );
}

export default function TabsLayout() {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, Platform.OS === 'ios' ? 20 : 8);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.canvas,
          borderTopColor: colors.borderHairline,
          borderTopWidth: 1,
          height: 60 + bottomPad,
          paddingBottom: bottomPad,
          paddingTop: 6,
          elevation: 0,
        },
        tabBarActiveTintColor: colors.textPrimary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: {
          fontFamily: 'Poppins_500Medium',
          fontSize: 11,
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Katalog',
          tabBarLabel: 'Katalog',
          tabBarIcon: ({ focused }) => <TabIcon Icon={Search} focused={focused} colors={colors} />,
        }}
      />
      <Tabs.Screen
        name="add-item"
        options={{
          title: 'Lapor',
          tabBarLabel: 'Lapor',
          tabBarIcon: ({ focused }) => <TabIcon Icon={PlusCircle} focused={focused} colors={colors} />,
        }}
      />
      <Tabs.Screen
        name="chats"
        options={{
          title: 'Obrolan',
          tabBarLabel: 'Obrolan',
          tabBarIcon: ({ focused }) => (
            <TabIcon Icon={MessageSquare} focused={focused} colors={colors} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Pos & Profil',
          tabBarLabel: 'Pos & Profil',
          tabBarIcon: ({ focused }) => <TabIcon Icon={User} focused={focused} colors={colors} />,
        }}
      />
    </Tabs>
  );
}

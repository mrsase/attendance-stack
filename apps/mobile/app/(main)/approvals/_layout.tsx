
import React from 'react';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';

const Tab = createMaterialTopTabNavigator();

export default function ApprovalsLayout() {
  return (
    <Tab.Navigator>
      <Tab.Screen name="leave-approvals" options={{ title: 'Leave' }} />
      <Tab.Screen name="corrections-approvals" options={{ title: 'Corrections' }} />
    </Tab.Navigator>
  );
}

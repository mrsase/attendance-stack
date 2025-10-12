














import React from 'react';







import { Tabs } from 'expo-router';















export default function MainLayout() {







  return (







    <Tabs>







      <Tabs.Screen name="index" options={{ title: 'Home' }} />







      <Tabs.Screen name="punch" options={{ title: 'Punch' }} />







      <Tabs.Screen name="leave" options={{ title: 'Leave' }} />







      <Tabs.Screen name="timesheet" options={{ title: 'Timesheet' }} />







      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />







    </Tabs>







  );







}













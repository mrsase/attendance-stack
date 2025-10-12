
import React, { useState } from 'react';
import { View, Text, Button, Alert, StyleSheet, ActivityIndicator } from 'react-native';
import apiClient from '../../api/client';

export default function PunchScreen() {
  const [loading, setLoading] = useState(false);

  const handlePunch = async () => {
    setLoading(true);
    try {
      // In a real app, you would get the location and wifi details here
      const response = await apiClient.post('/attendance/punch', {
        latitude: 35.76,
        longitude: 51.41,
        ssid: 'test-ssid',
        bssid: 'test-bssid',
      });
      Alert.alert('Success', 'Punched in/out successfully');
    } catch (error) {
      Alert.alert('Error', 'Failed to punch in/out');
    }
    setLoading(false);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Punch In/Out</Text>
      {loading ? (
        <ActivityIndicator size="large" color="#0000ff" />
      ) : (
        <Button title="Punch" onPress={handlePunch} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 24,
  },
});

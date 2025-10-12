
import React, { useState } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import { Button, ActivityIndicator, Text } from 'react-native-paper';
import apiClient from '../../api/client';
import * as Location from 'expo-location';
import * as Network from 'expo-network';

export default function PunchScreen() {
  const [loading, setLoading] = useState(false);

  const handlePunch = async () => {
    setLoading(true);
    try {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission denied');
        setLoading(false);
        return;
      }

      let location = await Location.getCurrentPositionAsync({});
      const { latitude, longitude } = location.coords;

      const networkState = await Network.getNetworkStateAsync();
      const ssid = networkState.isInternetReachable ? await Network.getSsidAsync() : null;
      const bssid = networkState.isInternetReachable ? await Network.getBssidAsync() : null;

      const response = await apiClient.post('/attendance/punch', {
        latitude,
        longitude,
        ssid,
        bssid,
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
        <ActivityIndicator animating={true} />
      ) : (
        <Button mode="contained" onPress={handlePunch} style={styles.button}>
          Punch
        </Button>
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
  button: {
    marginTop: 8,
  },
});

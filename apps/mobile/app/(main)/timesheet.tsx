
import React, { useState, useEffect } from 'react';
import { View, Text, Alert, FlatList, StyleSheet } from 'react-native';
import apiClient from '../../api/client';

interface TimesheetEntry {
  date: string;
  expectedMinutes: number;
  actualMinutes: number;
}

export default function TimesheetScreen() {
  const [timesheet, setTimesheet] = useState<TimesheetEntry[]>([]);

  useEffect(() => {
    fetchTimesheet();
  }, []);

  const fetchTimesheet = async () => {
    try {
      const response = await apiClient.get('/timesheets/me');
      setTimesheet(response.data);
    } catch (error) {
      Alert.alert('Error', 'Failed to fetch timesheet');
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>My Timesheet</Text>
      <FlatList
        data={timesheet}
        keyExtractor={(item) => item.date}
        renderItem={({ item }) => (
          <View style={styles.itemContainer}>
            <Text style={styles.itemText}>Date: {item.date}</Text>
            <Text style={styles.itemText}>Expected: {item.expectedMinutes} minutes</Text>
            <Text style={styles.itemText}>Actual: {item.actualMinutes} minutes</Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  itemContainer: {
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#ccc',
  },
  itemText: {
    fontSize: 16,
  },
});

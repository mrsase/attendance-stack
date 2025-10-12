
import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Alert, FlatList } from 'react-native';
import { Card, Title, Paragraph, Text } from 'react-native-paper';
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
      <Title style={styles.title}>My Timesheet</Title>
      <FlatList
        data={timesheet}
        keyExtractor={(item) => item.date}
        renderItem={({ item }) => (
          <Card style={styles.card}>
            <Card.Content>
              <Title>Date: {item.date}</Title>
              <Paragraph>Expected: {item.expectedMinutes} minutes</Paragraph>
              <Paragraph>Actual: {item.actualMinutes} minutes</Paragraph>
            </Card.Content>
          </Card>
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
  card: {
    marginVertical: 8,
  },
});

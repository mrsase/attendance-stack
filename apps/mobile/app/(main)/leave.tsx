
import React, { useState, useEffect } from 'react';
import { View, Text, Button, Alert, FlatList, TextInput, StyleSheet } from 'react-native';
import apiClient from '../../api/client';

interface LeaveRequest {
  id: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: string;
}

export default function LeaveScreen() {
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [leaveType, setLeaveType] = useState('DAILY');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');

  useEffect(() => {
    fetchLeaveRequests();
  }, []);

  const fetchLeaveRequests = async () => {
    try {
      const response = await apiClient.get('/leave/mine');
      setLeaveRequests(response.data);
    } catch (error) {
      Alert.alert('Error', 'Failed to fetch leave requests');
    }
  };

  const handleSubmit = async () => {
    try {
      await apiClient.post('/leave', { leaveType, startDate, endDate, reason });
      Alert.alert('Success', 'Leave request submitted successfully');
      fetchLeaveRequests();
    } catch (error) {
      Alert.alert('Error', 'Failed to submit leave request');
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Submit Leave Request</Text>
      <TextInput style={styles.input} placeholder="Start Date (YYYY-MM-DD)" value={startDate} onChangeText={setStartDate} />
      <TextInput style={styles.input} placeholder="End Date (YYYY-MM-DD)" value={endDate} onChangeText={setEndDate} />
      <TextInput style={styles.input} placeholder="Reason" value={reason} onChangeText={setReason} />
      <Button title="Submit" onPress={handleSubmit} />

      <Text style={styles.title}>My Leave Requests</Text>
      <FlatList
        data={leaveRequests}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.itemContainer}>
            <Text style={styles.itemText}>{item.reason}</Text>
            <Text style={styles.itemText}>{item.startDate} - {item.endDate}</Text>
            <Text style={styles.itemText}>{item.status}</Text>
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
    marginTop: 20,
    marginBottom: 10,
  },
  input: {
    height: 40,
    borderColor: 'gray',
    borderWidth: 1,
    marginBottom: 12,
    paddingHorizontal: 8,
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

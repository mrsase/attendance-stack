
import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Alert, FlatList } from 'react-native';
import { TextInput, Button, Card, Title, Paragraph, Text } from 'react-native-paper';
import apiClient from '../../api/client';
import { Calendar } from 'react-native-jalali-calendars';
import { isAfter, parseISO } from 'date-fns';
import SkeletonPlaceholder from 'react-native-skeleton-placeholder';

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
  const [loading, setLoading] = useState(true);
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
    setLoading(false);
  };

  const handleSubmit = async () => {
    if (!startDate || !endDate || !reason) {
      Alert.alert('Error', 'Please fill all fields');
      return;
    }

    if (isAfter(parseISO(startDate), parseISO(endDate))) {
      Alert.alert('Error', 'End date must be after start date');
      return;
    }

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
      <Title style={styles.title}>Submit Leave Request</Title>
      <Calendar
        onSelectDate={(date) => setStartDate(date)}
        placeholder="Select Start Date"
      />
      <Calendar
        onSelectDate={(date) => setEndDate(date)}
        placeholder="Select End Date"
      />
      <TextInput style={styles.input} label="Reason" value={reason} onChangeText={setReason} />
      <Button mode="contained" onPress={handleSubmit} style={styles.button}>
        Submit
      </Button>

      <Title style={styles.title}>My Leave Requests</Title>
      {loading ? (
        <SkeletonPlaceholder>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <View style={{ width: 60, height: 60, borderRadius: 50 }} />
            <View style={{ marginLeft: 20 }}>
              <View style={{ width: 120, height: 20, borderRadius: 4 }} />
              <View
                style={{ marginTop: 6, width: 80, height: 20, borderRadius: 4 }}
              />
            </View>
          </View>
        </SkeletonPlaceholder>
      ) : (
        <FlatList
          data={leaveRequests}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <Card style={styles.card}>
              <Card.Content>
                <Paragraph>{item.reason}</Paragraph>
                <Text>{item.startDate} - {item.endDate}</Text>
                <Text>Status: {item.status}</Text>
              </Card.Content>
            </Card>
          )}
          ListEmptyComponent={<Text>No leave requests found.</Text>}
        />
      )}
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
    marginBottom: 12,
  },
  button: {
    marginTop: 8,
  },
  card: {
    marginVertical: 8,
  },
});

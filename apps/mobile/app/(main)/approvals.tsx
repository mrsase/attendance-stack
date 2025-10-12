
import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Alert, FlatList } from 'react-native';
import { Card, Title, Paragraph, Button, Text } from 'react-native-paper';
import apiClient from '../../api/client';

interface LeaveRequest {
  id: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: string;
  user: {
    name: string;
  };
}

export default function ApprovalsScreen() {
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);

  useEffect(() => {
    fetchLeaveRequests();
  }, []);

  const fetchLeaveRequests = async () => {
    try {
      const response = await apiClient.get('/approvals/leave?scope=team');
      setLeaveRequests(response.data);
    } catch (error) {
      Alert.alert('Error', 'Failed to fetch leave requests for approval');
    }
  };

  const handleDecision = async (id: string, decision: 'approve' | 'reject') => {
    try {
      await apiClient.post(`/leave/${id}/decision`, { decision });
      Alert.alert('Success', `Leave request ${decision}d successfully`);
      fetchLeaveRequests();
    } catch (error) {
      Alert.alert('Error', 'Failed to process leave request decision');
    }
  };

  return (
    <View style={styles.container}>
      <Title style={styles.title}>Leave Requests for Approval</Title>
      <FlatList
        data={leaveRequests}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <Card style={styles.card}>
            <Card.Content>
              <Title>{item.user.name}</Title>
              <Paragraph>{item.reason}</Paragraph>
              <Text>{item.startDate} - {item.endDate}</Text>
              <Text>Status: {item.status}</Text>
            </Card.Content>
            <Card.Actions>
              <Button onPress={() => handleDecision(item.id, 'approve')}>Approve</Button>
              <Button onPress={() => handleDecision(item.id, 'reject')}>Reject</Button>
            </Card.Actions>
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

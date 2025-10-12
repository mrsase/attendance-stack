
import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Alert, FlatList } from 'react-native';
import { Card, Title, Paragraph, Button, Text } from 'react-native-paper';
import apiClient from '../../api/client';

interface CorrectionRequest {
  id: string;
  reason: string;
  status: string;
  user: {
    name: string;
  };
  requestedAt: string;
}

export default function CorrectionsApprovalsScreen() {
  const [correctionRequests, setCorrectionRequests] = useState<CorrectionRequest[]>([]);

  useEffect(() => {
    fetchCorrectionRequests();
  }, []);

  const fetchCorrectionRequests = async () => {
    try {
      const response = await apiClient.get('/approvals/corrections?scope=team');
      setCorrectionRequests(response.data);
    } catch (error) {
      Alert.alert('Error', 'Failed to fetch correction requests for approval');
    }
  };

  const handleDecision = async (id: string, decision: 'approve' | 'reject') => {
    try {
      await apiClient.post(`/corrections/${id}/decision`, { decision });
      Alert.alert('Success', `Correction request ${decision}d successfully`);
      fetchCorrectionRequests();
    } catch (error) {
      Alert.alert('Error', 'Failed to process correction request decision');
    }
  };

  return (
    <View style={styles.container}>
      <Title style={styles.title}>Correction Requests for Approval</Title>
      <FlatList
        data={correctionRequests}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <Card style={styles.card}>
            <Card.Content>
              <Title>{item.user.name}</Title>
              <Paragraph>{item.reason}</Paragraph>
              <Text>Requested at: {item.requestedAt}</Text>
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

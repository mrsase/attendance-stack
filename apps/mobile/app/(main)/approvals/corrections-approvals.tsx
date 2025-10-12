
import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Alert, FlatList } from 'react-native';
import { Card, Title, Paragraph, Button, Text } from 'react-native-paper';
import apiClient from '../../../api/client';
import SkeletonPlaceholder from 'react-native-skeleton-placeholder';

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
  const [loading, setLoading] = useState(true);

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
    setLoading(false);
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
      {loading ? (
        <SkeletonPlaceholder>
          <View style={{ width: '100%', height: 120, borderRadius: 4 }} />
        </SkeletonPlaceholder>
      ) : (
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
          ListEmptyComponent={<Text>No correction requests to approve.</Text>}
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
  card: {
    marginVertical: 8,
  },
});


import React, { useState } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import { TextInput, Button, Title } from 'react-native-paper';
import apiClient from '../../api/client';

export default function CorrectionsScreen() {
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');

  const handleSubmit = async () => {
    try {
      await apiClient.post('/corrections', { reason, notes });
      Alert.alert('Success', 'Correction request submitted successfully');
    } catch (error) {
      Alert.alert('Error', 'Failed to submit correction request');
    }
  };

  return (
    <View style={styles.container}>
      <Title style={styles.title}>Submit Correction Request</Title>
      <TextInput style={styles.input} label="Reason" value={reason} onChangeText={setReason} />
      <TextInput style={styles.input} label="Notes" value={notes} onChangeText={setNotes} multiline />
      <Button mode="contained" onPress={handleSubmit} style={styles.button}>
        Submit
      </Button>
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
  input: {
    marginBottom: 12,
  },
  button: {
    marginTop: 8,
  },
});

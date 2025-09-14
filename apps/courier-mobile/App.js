import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import LoginScreen from './screens/LoginScreen';
import JobsListScreen from './screens/JobsListScreen';
import JobDetailScreen from './screens/JobDetailScreen';
import ActiveJobScreen from './screens/ActiveJobScreen';
import EarningsScreen from './screens/EarningsScreen';
const Stack = createNativeStackNavigator();
export default function App(){ return (
  <NavigationContainer>
    <Stack.Navigator>
      <Stack.Screen name="Login" component={LoginScreen} />
    </Stack.Navigator>
  </NavigationContainer>
)}

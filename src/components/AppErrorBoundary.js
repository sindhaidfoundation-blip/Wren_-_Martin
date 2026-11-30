import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import theme from "../theme";

export default class AppErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { hasError: false }; }
  static getDerivedStateFromError() { return { hasError: true }; }
  componentDidCatch() {}
  render() {
    if (this.state.hasError) return <View style={styles.container}>
      <Text style={styles.title}>Something went wrong</Text>
      <Text style={styles.message}>The app could not display this screen. Please try again.</Text>
      <TouchableOpacity accessibilityRole="button" activeOpacity={0.8} onPress={() => this.setState({ hasError: false })} style={styles.button}><Text style={styles.buttonText}>Try again</Text></TouchableOpacity>
    </View>;
    return this.props.children;
  }
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background, alignItems: "center", justifyContent: "center", padding: 24 },
  title: { color: theme.colors.ink, fontSize: 22, fontWeight: "800", textAlign: "center" },
  message: { color: theme.colors.muted, fontSize: 14, lineHeight: 21, textAlign: "center", marginTop: 10 },
  button: { minHeight: 48, minWidth: 140, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: theme.colors.green, marginTop: 20, paddingHorizontal: 20 },
  buttonText: { color: theme.colors.white, fontWeight: "800" }
});

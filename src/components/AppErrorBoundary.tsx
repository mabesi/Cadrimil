import React, { Component, ErrorInfo, ReactNode } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Colors } from '../constants/colors';

interface AppErrorBoundaryProps {
    children: ReactNode;
}

interface AppErrorBoundaryState {
    error: Error | null;
}

/**
 * Last-resort UI boundary. It keeps a render error from leaving the user on a
 * blank screen and is the single place to wire crash reporting later.
 */
export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
    state: AppErrorBoundaryState = { error: null };

    static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
        return { error };
    }

    componentDidCatch(error: Error, info: ErrorInfo) {
        console.error('Unhandled UI error:', error, info.componentStack);
    }

    private handleRetry = () => {
        this.setState({ error: null });
    };

    render() {
        const { error } = this.state;

        if (!error) {
            return this.props.children;
        }

        return (
            <View style={styles.container}>
                <Text style={styles.title}>Algo deu errado</Text>
                <Text style={styles.message}>
                    O Cadrimil encontrou um erro inesperado. Seus dados salvos continuam no
                    aparelho.
                </Text>
                <Text style={styles.detail} numberOfLines={3}>
                    {error.message}
                </Text>
                <TouchableOpacity
                    style={styles.button}
                    onPress={this.handleRetry}
                    accessibilityRole="button"
                    accessibilityLabel="Tentar novamente"
                    testID="error-boundary-retry"
                >
                    <Text style={styles.buttonText}>Tentar novamente</Text>
                </TouchableOpacity>
            </View>
        );
    }
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        padding: 24,
        backgroundColor: Colors.background,
    },
    title: {
        fontSize: 22,
        fontWeight: '700',
        color: Colors.text,
        marginBottom: 12,
        textAlign: 'center',
    },
    message: {
        fontSize: 15,
        color: Colors.textSecondary,
        textAlign: 'center',
        marginBottom: 16,
    },
    detail: {
        fontSize: 12,
        color: Colors.textMuted,
        textAlign: 'center',
        marginBottom: 24,
    },
    button: {
        backgroundColor: Colors.primary,
        borderRadius: 8,
        paddingVertical: 12,
        paddingHorizontal: 20,
        alignItems: 'center',
    },
    buttonText: {
        color: Colors.white,
        fontSize: 16,
        fontWeight: '600',
    },
});

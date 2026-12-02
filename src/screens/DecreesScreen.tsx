// Decrees Screen
import React from 'react';
import { View, Text, ScrollView, StyleSheet, Linking, TouchableOpacity } from 'react-native';
import { useData } from '../context/DataContext';
import { DataStatusBanner } from '../components/DataStatusBanner';
import { Colors } from '../constants/colors';
import { GlobalStyles } from '../constants/styles';

export function DecreesScreen() {
    const { cadrimilData } = useData();

    const handleOpenLink = (url: string) => {
        let protocol: string | null = null;

        try {
            protocol = new URL(url).protocol;
        } catch {
            protocol = null;
        }

        if (protocol !== 'https:') {
            console.warn('Blocked non-https decree link');
            return;
        }

        Linking.openURL(url).catch((err) => {
            console.error('Error opening link:', err);
        });
    };

    return (
        <ScrollView style={GlobalStyles.container}>
            <DataStatusBanner />
            <View style={styles.content}>
                <Text style={styles.title}>Referências Legais</Text>

                {cadrimilData.decretos.map((decreto, index) => (
                    <View key={index} style={styles.decreeCard}>
                        <Text style={styles.decreeTitle}>{decreto.title}</Text>
                        <View style={styles.decreeInfo}>
                            <Text style={styles.decreeNumber}>{decreto.decree}</Text>
                            <Text style={styles.decreeText}>, de {decreto.date}.</Text>
                        </View>
                        <TouchableOpacity
                            style={styles.linkButton}
                            onPress={() => handleOpenLink(decreto.link)}
                            accessibilityRole="link"
                            accessibilityLabel={`Abrir ${decreto.decree} no navegador`}
                        >
                            <Text style={styles.linkText}>[Ver na íntegra]</Text>
                        </TouchableOpacity>
                    </View>
                ))}
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    content: {
        padding: 20,
    },
    title: {
        fontSize: 24,
        fontWeight: 'bold',
        color: Colors.text,
        marginBottom: 16,
    },
    decreeCard: {
        backgroundColor: Colors.white,
        borderWidth: 1,
        borderColor: Colors.borderLight,
        borderRadius: 12,
        padding: 16,
        marginBottom: 12,
        shadowColor: Colors.black,
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
        elevation: 2,
    },
    decreeTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: Colors.text,
        marginBottom: 8,
    },
    decreeInfo: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        marginBottom: 8,
    },
    decreeNumber: {
        fontSize: 14,
        color: Colors.secondary,
        fontFamily: 'monospace',
        fontWeight: 'bold',
    },
    decreeText: {
        fontSize: 14,
        color: Colors.text,
    },
    linkButton: {
        marginTop: 4,
    },
    linkText: {
        fontSize: 14,
        color: Colors.secondaryLight,
        fontWeight: '500',
        textDecorationLine: 'underline',
    },
});

import React, { useState, useEffect } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { X, Download, Eye, Share2, FileText, FileSpreadsheet } from 'lucide-react-native';
import { COLORS } from '../theme/colors';

let externalShowHandler = null;

export function showExportReadyDialog(config) {
  if (externalShowHandler) {
    externalShowHandler(config);
    return true;
  }
  return false;
}

export const ExportReadyModal = () => {
  const [dialog, setDialog] = useState(null);

  useEffect(() => {
    externalShowHandler = (config) => setDialog(config);
    return () => {
      externalShowHandler = null;
    };
  }, []);

  if (!dialog) return null;

  const isCsv = dialog.kind === 'csv';
  const closeAndRun = (action) => {
    setDialog(null);
    if (typeof action === 'function') {
      // Allow Android Modal dialog window to dismiss before launching SAF / preview / share intents
      setTimeout(() => {
        action();
      }, 180);
    }
  };

  return (
    <Modal
      visible={Boolean(dialog)}
      transparent
      animationType="fade"
      onRequestClose={() => setDialog(null)}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              {isCsv ? (
                <FileSpreadsheet size={19} color="#FFFFFF" />
              ) : (
                <FileText size={19} color="#FFFFFF" />
              )}
              <Text style={styles.headerTitle}>{dialog.title || 'File Ready'}</Text>
            </View>
            <TouchableOpacity
              onPress={() => setDialog(null)}
              style={styles.closeIconBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <X size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <View style={styles.body}>
            <View style={styles.fileBadge}>
              {isCsv ? (
                <FileSpreadsheet size={15} color={COLORS.greenDark} />
              ) : (
                <FileText size={15} color={COLORS.roseText} />
              )}
              <Text style={styles.fileName} numberOfLines={2}>
                {dialog.filename}
              </Text>
            </View>

            <Text style={styles.desc}>{dialog.message}</Text>

            <TouchableOpacity
              onPress={() => closeAndRun(dialog.onSave)}
              style={[styles.actionBtn, styles.saveBtn]}
            >
              <Download size={16} color="#FFFFFF" />
              <Text style={styles.actionTxtWhite}>Save to Phone</Text>
            </TouchableOpacity>

            {dialog.onOpenPrint && (
              <TouchableOpacity
                onPress={() => closeAndRun(dialog.onOpenPrint)}
                style={[styles.actionBtn, styles.openBtn]}
              >
                <Eye size={16} color="#FFFFFF" />
                <Text style={styles.actionTxtWhite}>Open / Print</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              onPress={() => closeAndRun(dialog.onShare)}
              style={[styles.actionBtn, styles.shareBtn]}
            >
              <Share2 size={16} color={COLORS.navy} />
              <Text style={styles.actionTxtNavy}>Share</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setDialog(null)}
              style={[styles.actionBtn, styles.closeBtn]}
            >
              <Text style={styles.closeBtnTxt}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.58)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    overflow: 'hidden',
    elevation: 10,
  },
  header: {
    backgroundColor: COLORS.navyDark,
    paddingHorizontal: 16,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '800',
  },
  closeIconBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: 16,
    gap: 10,
  },
  fileBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  fileName: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  desc: {
    fontSize: 12,
    color: COLORS.textMuted,
    lineHeight: 17,
    marginBottom: 2,
  },
  actionBtn: {
    borderRadius: 11,
    paddingVertical: 11,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveBtn: {
    backgroundColor: COLORS.greenActive,
  },
  openBtn: {
    backgroundColor: COLORS.navy,
  },
  shareBtn: {
    backgroundColor: COLORS.blueSoftBg,
    borderWidth: 1,
    borderColor: COLORS.blueSoftBorder,
  },
  closeBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 2,
  },
  actionTxtWhite: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  actionTxtNavy: {
    color: COLORS.navy,
    fontSize: 13.5,
    fontWeight: '800',
  },
  closeBtnTxt: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
});

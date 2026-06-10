import React from "react";
import {
  Box,
  Button,
  HStack,
  Spacer,
  Spinner,
  Tag,
  TagLabel,
  TagLeftIcon,
  Text,
  VStack,
} from "@chakra-ui/react";
import { MdAutoAwesome, MdCloudUpload, MdReceiptLong } from "react-icons/md";

const METHOD_LABELS = {
  arca: {
    label: "ARCA (AFIP)",
    icon: MdReceiptLong,
    color: "blue",
    helper: "Facturas A, B o C (formato AFIP)",
    loadingText: (fileName) => `Procesando ${fileName}...`,
  },
  ai: {
    label: "Otras (con IA)",
    icon: MdAutoAwesome,
    color: "purple",
    helper: "Cualquier formato de factura en PDF",
    loadingText: (fileName) =>
      `Analizando ${fileName} con IA... puede tardar unos segundos`,
  },
};

const InvoiceUploadStep = ({
  loading,
  fileName,
  dragOver,
  setDragOver,
  fileInputRef,
  handleFileSelect,
  handleDrop,
  onPickFile,
  method,
  onChangeMethod,
}) => {
  const cfg = METHOD_LABELS[method];
  if (!cfg) return null;

  const handleDropZoneClick = () => {
    if (loading) return;
    onPickFile();
  };

  const handleDropGuarded = (e) => {
    if (loading) { e.preventDefault(); return; }
    handleDrop(e);
  };

  return (
    <VStack align="stretch" gap={4}>
      <HStack>
        <Tag size="lg" colorScheme={cfg.color} borderRadius="full">
          <TagLeftIcon as={cfg.icon} />
          <TagLabel>Método: {cfg.label}</TagLabel>
        </Tag>
        <Spacer />
        {onChangeMethod && (
          <Button
            size="sm"
            variant="outline"
            onClick={onChangeMethod}
            isDisabled={loading}
          >
            Cambiar método
          </Button>
        )}
      </HStack>

      <Box
        border="3px dashed"
        borderColor={dragOver ? "blue.400" : "gray.300"}
        borderRadius="lg"
        p={10}
        textAlign="center"
        bg={dragOver ? "blue.50" : "gray.50"}
        cursor={loading ? "wait" : "pointer"}
        transition="all 0.2s"
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDropGuarded}
        onClick={handleDropZoneClick}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf"
          style={{ display: "none" }}
          onChange={handleFileSelect}
        />
        {loading ? (
          <VStack gap={4}>
            <Spinner size="xl" color={`${cfg.color}.500`} />
            <Text fontSize="lg">{cfg.loadingText(fileName)}</Text>
          </VStack>
        ) : (
          <VStack gap={3}>
            <Box as={MdCloudUpload} size="60px" color="gray.400" />
            <Text fontSize="lg" fontWeight="bold">
              Arrastra un PDF o hace clic para seleccionar
            </Text>
            <Text fontSize="sm" color="gray.500">
              {cfg.helper}
            </Text>
          </VStack>
        )}
      </Box>
    </VStack>
  );
};

export default InvoiceUploadStep;

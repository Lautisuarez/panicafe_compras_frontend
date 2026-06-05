import React from "react";
import {
  Box,
  Heading,
  Icon,
  SimpleGrid,
  Text,
  VStack,
} from "@chakra-ui/react";
import { MdReceiptLong, MdAutoAwesome } from "react-icons/md";

const MethodCard = ({ icon, title, description, onClick }) => (
  <Box
    as="button"
    type="button"
    onClick={onClick}
    textAlign="left"
    borderWidth="2px"
    borderColor="gray.200"
    borderRadius="lg"
    bg="white"
    p={6}
    minH="220px"
    transition="all 0.2s"
    _hover={{ borderColor: "blue.400", bg: "blue.50", transform: "translateY(-2px)" }}
    _focus={{ outline: "none", borderColor: "blue.500", boxShadow: "outline" }}
  >
    <VStack align="start" gap={3}>
      <Icon as={icon} boxSize={10} color="blue.500" />
      <Heading as="h3" size="md">
        {title}
      </Heading>
      <Text fontSize="sm" color="gray.600">
        {description}
      </Text>
    </VStack>
  </Box>
);

const InvoiceMethodStep = ({ onSelect }) => (
  <VStack align="stretch" gap={6}>
    <Box>
      <Heading as="h2" size="md" mb={1}>
        Elegi el metodo de escaneo
      </Heading>
      <Text fontSize="sm" color="gray.600">
        Si la factura tiene el formato oficial AFIP/ARCA usa el metodo
        clasico. Para cualquier otro formato (proveedores con plantilla
        propia, facturas no electronicas, etc.) usa el metodo con IA.
      </Text>
    </Box>

    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
      <MethodCard
        icon={MdReceiptLong}
        title="ARCA (AFIP)"
        description="Facturas A, B o C con el formato oficial AFIP/ARCA. Lectura rapida y precisa con el parser tradicional."
        onClick={() => onSelect("arca")}
      />
      <MethodCard
        icon={MdAutoAwesome}
        title="Otras (con IA)"
        description="Cualquier otro formato de factura en PDF. Procesamos el documento con IA (Claude) para extraer los datos. Tarda unos segundos mas."
        onClick={() => onSelect("ai")}
      />
    </SimpleGrid>
  </VStack>
);

export default InvoiceMethodStep;

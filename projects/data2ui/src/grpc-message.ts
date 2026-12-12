import {
  type DescMessage,
  type MessageShape,
  type Registry,
  create,
  fromBinary,
  isMessage,
  toBinary,
  toJson,
} from '@bufbuild/protobuf';
import { type Any, AnySchema } from '@bufbuild/protobuf/wkt';
import { base64Decode } from '@bufbuild/protobuf/wire';
import type { GrpcMessage, GrpcMessageClass, ToProtobufJSONOptions } from '@ngx-grpc/common';
import type { BinaryReader, BinaryWriter, ByteSource } from 'google-protobuf';

/** Logging must work even when the host uses an unknown or unreadable application schema. */
function contextJson(context: Any, registry?: Registry, options?: ToProtobufJSONOptions) {
  const { typeUrl, value } = context;
  const name = typeUrl.slice(typeUrl.lastIndexOf('/') + 1);
  try {
    if (name && registry?.getMessage(name)) return toJson(AnySchema, context, { registry });
    const message = options?.messagePool?.get(name);
    if (message) {
      const fields = message.deserializeBinary(value).toProtobufJSON(options);
      return { ...fields, '@type': typeUrl };
    }
  } catch {
    // A logging failure must not block the original binary call.
  }
  return { typeUrl, byteLength: value.length };
}

/** Gives ngx-grpc its message-class interface while keeping the library's Buf message types. */
export function grpcMessage<S extends DescMessage>(
  schema: S,
  { validateSize, registry }: { validateSize?: (bytes: number) => void; registry?: Registry } = {},
) {
  class Payload implements GrpcMessage {
    static readonly id = schema.typeName;

    constructor(public value: MessageShape<S> = create(schema)) {}

    static deserializeBinary(data: ByteSource): Payload {
      const bytes =
        typeof data === 'string' ? base64Decode(data) : data instanceof Uint8Array ? data : new Uint8Array(data);
      validateSize?.(bytes.length);
      return new Payload(fromBinary(schema, bytes));
    }

    static deserializeBinaryFromReader(message: Payload, reader: BinaryReader): void {
      const start = reader.getCursor();
      while (reader.nextField() && !reader.isEndGroup()) reader.skipField();
      message.value = Payload.deserializeBinary(reader.getBuffer().subarray(start, reader.getCursor())).value;
    }

    static serializeBinaryToWriter(message: Payload, writer: BinaryWriter): void {
      const bytes = message.serializeBinary();
      writer.writeSerializedMessage(bytes, 0, bytes.length);
    }

    serializeBinary(): Uint8Array {
      return toBinary(schema, this.value);
    }

    toObject(): MessageShape<S> {
      return this.value;
    }

    toJSON() {
      return this.toProtobufJSON();
    }

    toProtobufJSON(options?: ToProtobufJSONOptions) {
      const value = this.value;
      if (!('context' in value) || !isMessage(value.context, AnySchema)) return toJson(schema, value);
      // Only the two RPC requests have a top-level Any. Keep the rest of the JSON canonical.
      const fields = toJson(schema, { ...value, context: undefined });
      if (!fields || typeof fields !== 'object' || Array.isArray(fields)) return fields;
      return { ...fields, context: contextJson(value.context, registry, options) };
    }
  }
  return Payload satisfies GrpcMessageClass<Payload>;
}

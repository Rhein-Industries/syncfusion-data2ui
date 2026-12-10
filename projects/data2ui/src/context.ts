import { type DescMessage, type MessageInitShape, create } from '@bufbuild/protobuf';
import { type Any, anyPack } from '@bufbuild/protobuf/wkt';

export type Data2uiContext = Any;

/** Encodes an application message for the backend using its protobuf type and binary payload. */
export function createData2uiContext<S extends DescMessage>(schema: S, value: MessageInitShape<S>): Data2uiContext {
  return anyPack(schema, create(schema, value));
}

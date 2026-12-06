import { Category, type CategoryDoc } from "../models/Category";

export const findAll = () => Category.find();

export const findById = (id: string) => Category.findById(id);

export const create = (data: Partial<CategoryDoc>) => Category.create(data);

export const deleteById = (id: string) => Category.findByIdAndDelete(id);

export const count = (): Promise<number> => Category.countDocuments();

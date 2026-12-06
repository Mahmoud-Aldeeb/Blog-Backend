import nodemailer from "nodemailer";
import { emailCredentials } from "../config/env";

const sendEmail = async (userEmail: string, subject: string, htmlTemplate: string): Promise<void> => {
  try {
    const { address, password } = emailCredentials();
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: { user: address, pass: password },
    });

    const info = await transporter.sendMail({
      from: address,
      to: userEmail,
      subject,
      html: htmlTemplate,
    });
    console.log("Email Sent: " + info.response);
  } catch (error) {
    console.log(error);
    throw new Error("Internal Server Error (nodemailer)");
  }
};

export default sendEmail;
